/**
 * 统一买卖信号算法
 * 融合K均交易法 + MACD动量 + 量价配合 + 多周期共振
 * 
 * 买入条件（评分制，≥5分触发）:
 *   - 均线金叉 MA150×MA750 (3分) / MA5×MA10 (2分)
 *   - 突破前高 (3分)
 *   - MACD金叉 (2分)
 *   - 站上关键均线 MA150/MA750 (各1分)
 *   - 量能放大 (1分)
 *   - 多周期共振加分 (日线趋势+2, 60分钟MACD+2, 三周期共振+3)
 * 
 * 卖出条件（评分制，≥5分触发）:
 *   - 均线死叉 MA150×MA750 (3分) / MA5×MA10 (2分)
 *   - 跌破前低 (3分)
 *   - MACD死叉 (2分)
 *   - 跌破关键均线 MA150/MA750 (各1-2分)
 *   - MACD翻绿 (1分)
 *   - 多周期共振减分 (日线空头+2, 60分钟MACD死叉+2, 三周期空头共振+3)
 */

const Signals = (() => {

  // ========== 高低点计算（ZigZag） ==========

  function calcSwingPoints(highs, lows, lookback = 5) {
    const n = highs.length;
    const swingHighs = [];
    const swingLows = [];

    for (let i = lookback; i < n - lookback; i++) {
      let isHigh = true;
      for (let j = i - lookback; j <= i + lookback; j++) {
        if (j !== i && highs[j] > highs[i]) { isHigh = false; break; }
      }
      if (isHigh) swingHighs.push({ index: i, value: highs[i], type: 'high' });

      let isLow = true;
      for (let j = i - lookback; j <= i + lookback; j++) {
        if (j !== i && lows[j] < lows[i]) { isLow = false; break; }
      }
      if (isLow) swingLows.push({ index: i, value: lows[i], type: 'low' });
    }

    const allPoints = [...swingHighs, ...swingLows].sort((a, b) => a.index - b.index);
    const zigzag = [];
    let lastType = null;
    for (const pt of allPoints) {
      if (lastType !== pt.type) {
        zigzag.push({ ...pt });
        lastType = pt.type;
      } else {
        const last = zigzag[zigzag.length - 1];
        if (pt.type === 'high' && pt.value > last.value) zigzag[zigzag.length - 1] = { ...pt };
        else if (pt.type === 'low' && pt.value < last.value) zigzag[zigzag.length - 1] = { ...pt };
      }
    }
    return { swingHighs, swingLows, zigzag };
  }

  function getPrevSwingPoints(idx, swingHighs, swingLows) {
    let prevHigh = null, prevLow = null;
    for (let i = swingHighs.length - 1; i >= 0; i--) {
      if (swingHighs[i].index < idx - 2) { prevHigh = swingHighs[i]; break; }
    }
    for (let i = swingLows.length - 1; i >= 0; i--) {
      if (swingLows[i].index < idx - 2) { prevLow = swingLows[i]; break; }
    }
    return { prevHigh, prevLow };
  }

  // ========== 简易MA计算 ==========

  function calcSimpleMA(closes, period) {
    const n = closes.length;
    const ma = new Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      let s = 0;
      for (let j = i - period + 1; j <= i; j++) s += closes[j];
      ma[i] = s / period;
    }
    return ma;
  }

  // ========== 统一信号算法 ==========

  function calcSignals(data) {
    const { closes, highs, lows, opens, vols, ma150, ma750, macd } = data;
    // 多周期共振数据（可选，由外部传入）
    const multiTF = data.multiTimeframe || null;
    const n = closes.length;
    const signals = [];
    if (n < 15) return signals;

    // 高低点
    const { swingHighs, swingLows } = calcSwingPoints(highs, lows, 5);

    // 短期均线 MA5/MA10
    const ma5 = calcSimpleMA(closes, 5);
    const ma10 = calcSimpleMA(closes, 10);

    // MACD 数据
    const dif = macd?.dif;
    const dea = macd?.dea;
    const hist = macd?.histogram;

    // 成交量基准（20周期均量）
    let volMa20 = null;
    if (vols) {
      volMa20 = new Array(n).fill(null);
      for (let i = 19; i < n; i++) {
        let s = 0;
        for (let j = i - 19; j <= i; j++) s += (vols[j] || 0);
        volMa20[i] = s / 20;
      }
    }

    for (let i = 12; i < n; i++) {
      const p = closes[i];
      const p1 = closes[i - 1];
      const high = highs[i];
      const low = lows[i];
      const open = opens ? opens[i] : p;

      const reasons = [];
      let buyScore = 0, sellScore = 0;
      let buyPrices = [], sellPrices = [];

      // -- 长期均线 --
      const m150 = ma150?.[i], m150p = ma150?.[i - 1];
      const m750 = ma750?.[i], m750p = ma750?.[i - 1];

      // -- 短期均线 --
      const m5 = ma5[i], m5p = ma5[i - 1];
      const m10 = ma10[i], m10p = ma10[i - 1];

      // -- MACD --
      const difCur = dif?.[i], difPrev = dif?.[i - 1];
      const deaCur = dea?.[i], deaPrev = dea?.[i - 1];
      const histCur = hist?.[i], histPrev = hist?.[i - 1];

      // ==================== 买入条件 ====================

      // 1. MA150上穿MA750 (金叉) → 3分
      if (m150p != null && m750p != null && m150 != null && m750 != null) {
        if (m150p < m750p && m150 >= m750) {
          reasons.push('均线金叉');
          buyScore += 3;
          if (m750) buyPrices.push(m750);
        }
      }

      // 2. 突破前高 → 3分
      const { prevHigh, prevLow } = getPrevSwingPoints(i, swingHighs, swingLows);
      if (prevHigh && high > prevHigh.value && highs[i - 1] <= prevHigh.value) {
        reasons.push('突破前高');
        buyScore += 3;
        buyPrices.push(prevHigh.value);
      }

      // 3. MACD金叉（DIF上穿DEA），近3根内也算 → 2分
      if (difCur != null && deaCur != null) {
        let macdGolden = difPrev != null && deaPrev != null && difPrev <= deaPrev && difCur > deaCur;
        if (!macdGolden) {
          for (let back = 1; back <= 3 && !macdGolden; back++) {
            const bi = i - back;
            if (bi < 1 || !dif[bi] || !dea[bi] || !dif[bi-1] || !dea[bi-1]) continue;
            if (dif[bi-1] <= dea[bi-1] && dif[bi] > dea[bi] && difCur > deaCur) macdGolden = true;
          }
        }
        if (macdGolden) {
          reasons.push('MACD金叉');
          buyScore += 2;
        }
      }

      // 4. MA5上穿MA10，近3根内也算 → 2分
      if (m5 != null && m10 != null) {
        let ma5Golden = m5p != null && m10p != null && m5p <= m10p && m5 > m10;
        if (!ma5Golden) {
          for (let back = 1; back <= 3 && !ma5Golden; back++) {
            const bi = i - back;
            if (bi < 1 || !ma5[bi] || !ma10[bi] || !ma5[bi-1] || !ma10[bi-1]) continue;
            if (ma5[bi-1] <= ma10[bi-1] && ma5[bi] > ma10[bi] && m5 > m10) ma5Golden = true;
          }
        }
        if (ma5Golden && buyScore >= 2) {
          reasons.push('短期金叉');
          buyScore += 2;
        }
      }

      // 5. 站上MA150 → 1分
      if (m150 != null && m150p != null && p1 < m150p && p >= m150) {
        reasons.push('站上操作线');
        buyScore += 1;
        buyPrices.push(m150);
      }

      // 6. 站上MA750 → 1分
      if (m750 != null && m750p != null && p1 < m750p && p >= m750) {
        reasons.push('站上牛熊线');
        buyScore += 1;
        buyPrices.push(m750);
      }

      // 7. 支撑企稳（触前低反弹） → 1分
      if (prevLow && low <= prevLow.value * 1.005 && p > p1 && p > prevLow.value && buyScore >= 2) {
        reasons.push('支撑企稳');
        buyScore += 1;
        buyPrices.push(prevLow.value);
      }

      // 8. 量能放大 → 1分
      if (vols && volMa20 && buyScore >= 3) {
        const vol = vols[i] || 0;
        const ref = volMa20[i] || vol;
        if (vol > ref * 1.3) {
          reasons.push('放量');
          buyScore += 1;
        }
      }

      // ==================== 多周期共振加分（买入）====================
      if (multiTF && buyScore >= 2) {
        let resonanceCount = 0;

        // 9a. 日线趋势为多头 → +2分
        if (multiTF.dailyTrend === 'strong_bull' || multiTF.dailyTrend === 'bull_correction') {
          reasons.push('日线多头');
          buyScore += 2;
          resonanceCount++;
        }

        // 9b. 60分钟MACD在零轴上方或金叉 → +2分
        if (multiTF.h60MacdState === 'golden' || multiTF.h60MacdState === 'above_zero') {
          reasons.push('60分MACD多');
          buyScore += 2;
          resonanceCount++;
        }

        // 9c. 日线+60分钟+15分钟三周期共振（大周期全部看多）→ 额外+3分
        if (resonanceCount >= 2 && multiTF.dailyTrend === 'strong_bull') {
          reasons.push('⚡三级共振');
          buyScore += 3;
        }
      }

      // ==================== 卖出条件 ====================

      // 1. MA150下穿MA750 (死叉) → 3分
      if (m150p != null && m750p != null && m150 != null && m750 != null) {
        if (m150p > m750p && m150 <= m750) {
          reasons.push('均线死叉');
          sellScore += 3;
          if (m750) sellPrices.push(m750);
        }
      }

      // 2. 跌破前低 → 3分
      if (prevLow && low < prevLow.value && lows[i - 1] >= prevLow.value) {
        reasons.push('跌破前低');
        sellScore += 3;
        sellPrices.push(prevLow.value);
      }

      // 3. MACD死叉 → 2分
      if (difCur != null && deaCur != null && difPrev != null && deaPrev != null) {
        if (difPrev >= deaPrev && difCur < deaCur) {
          reasons.push('MACD死叉');
          sellScore += 2;
        }
      }

      // 4. MA5下穿MA10 → 2分
      if (m5p != null && m10p != null && m5 != null && m10 != null) {
        if (m5p >= m10p && m5 < m10) {
          reasons.push('短期死叉');
          sellScore += 2;
        }
      }

      // 5. 跌破MA150 → 1分
      if (m150 != null && m150p != null && p1 > m150p && p <= m150) {
        reasons.push('跌破操作线');
        sellScore += 1;
        sellPrices.push(m150);
      }

      // 6. 跌破MA750 → 2分
      if (m750 != null && m750p != null && p1 > m750p && p <= m750) {
        reasons.push('跌破牛熊线');
        sellScore += 2;
        sellPrices.push(m750);
      }

      // 7. MACD翻绿 → 1分
      if (histPrev != null && histCur != null && histPrev > 0 && histCur < 0 && sellScore >= 2) {
        reasons.push('动能转弱');
        sellScore += 1;
      }

      // 8. 受阻前高回落 → 1分
      if (prevHigh && high >= prevHigh.value * 0.998 && opens && opens[i] && p < opens[i] && p < p1 && sellScore >= 2) {
        reasons.push('受阻回落');
        sellScore += 1;
        sellPrices.push(prevHigh.value);
      }

      // ==================== 多周期共振加分（卖出）====================
      if (multiTF && sellScore >= 2) {
        let bearResonance = 0;

        // 9a. 日线趋势为空头 → +2分
        if (multiTF.dailyTrend === 'strong_bear' || multiTF.dailyTrend === 'bear_rally') {
          reasons.push('日线空头');
          sellScore += 2;
          bearResonance++;
        }

        // 9b. 60分钟MACD死叉或零轴下方 → +2分
        if (multiTF.h60MacdState === 'dead' || multiTF.h60MacdState === 'below_zero') {
          reasons.push('60分MACD空');
          sellScore += 2;
          bearResonance++;
        }

        // 9c. 三周期空头共振 → 额外+3分
        if (bearResonance >= 2 && multiTF.dailyTrend === 'strong_bear') {
          reasons.push('⚡三级空头共振');
          sellScore += 3;
        }
      }

      // ==================== 输出信号 ====================

      const MIN_GAP = 5;
      const hasResonance = multiTF && reasons.some(r => r.includes('共振') || r.includes('日线') || r.includes('60分'));

      if (buyScore >= 5 && buyScore > sellScore) {
        const lastBuy = signals.filter(s => s.type === 'buy');
        const gap = lastBuy.length ? i - lastBuy[lastBuy.length - 1].index : MIN_GAP + 1;
        if (gap >= MIN_GAP) {
          const buyPrice = buyPrices.length > 0 ? Math.min(...buyPrices) : p;
          const isTripleResonance = reasons.includes('⚡三级共振');
          signals.push({
            index: i,
            type: 'buy',
            price: buyPrice,
            label: isTripleResonance ? '共振强买' : (hasResonance ? '共振买' : '强买'),
            color: isTripleResonance ? '#ff6600' : '#ffaa00',
            strength: isTripleResonance ? 'resonance' : 'strong',
            score: buyScore,
            reason: reasons.join(' + ')
          });
        }
      }

      if (sellScore >= 5 && sellScore > buyScore) {
        const lastSell = signals.filter(s => s.type === 'sell');
        const gap = lastSell.length ? i - lastSell[lastSell.length - 1].index : MIN_GAP + 1;
        if (gap >= MIN_GAP) {
          const sellPrice = sellPrices.length > 0 ? Math.max(...sellPrices) : p;
          const isTripleResonance = reasons.includes('⚡三级空头共振');
          signals.push({
            index: i,
            type: 'sell',
            price: sellPrice,
            label: isTripleResonance ? '共振强卖' : (hasResonance ? '共振卖' : '强卖'),
            color: isTripleResonance ? '#0088ff' : '#00aaff',
            strength: isTripleResonance ? 'resonance' : 'strong',
            score: sellScore,
            reason: reasons.join(' + ')
          });
        }
      }
    }

    return signals;
  }

  // ========== 多周期共振分析 ==========

  /**
   * 分析多周期数据，生成 multiTimeframe 对象供 calcSignals 使用
   * @param {object} dailyData - 日线数据 { closes, highs, lows, ma150, ma750, macd }
   * @param {object} h60Data   - 60分钟数据 { closes, highs, lows, ma150, ma750, macd }
   * @returns {object} { dailyTrend, h60MacdState, dailyMacdState, h60Trend, resonanceLevel }
   */
  function analyzeMultiTimeframe(dailyData, h60Data) {
    const result = {
      dailyTrend: 'unknown',
      dailyMacdState: 'unknown',
      h60Trend: 'unknown',
      h60MacdState: 'unknown',
      resonanceLevel: 0,       // 0=无, 1=部分, 2=强共振
      resonanceDirection: null  // 'bull' | 'bear' | null
    };

    // === 日线趋势分析 ===
    if (dailyData && dailyData.closes && dailyData.closes.length > 0) {
      const last = dailyData.closes.length - 1;
      const price = dailyData.closes[last];
      const m150 = dailyData.ma150?.[last];
      const m750 = dailyData.ma750?.[last];
      result.dailyTrend = getTrendState(price, m150, m750);

      // 日线MACD状态
      const dif = dailyData.macd?.dif;
      const dea = dailyData.macd?.dea;
      if (dif && dea && dif[last] != null && dea[last] != null) {
        if (dif[last] > dea[last] && (last < 1 || dif[last - 1] <= dea[last - 1])) {
          result.dailyMacdState = 'golden';  // 刚金叉
        } else if (dif[last] < dea[last] && (last < 1 || dif[last - 1] >= dea[last - 1])) {
          result.dailyMacdState = 'dead';    // 刚死叉
        } else if (dif[last] > 0 && dea[last] > 0) {
          result.dailyMacdState = 'above_zero';
        } else if (dif[last] < 0 && dea[last] < 0) {
          result.dailyMacdState = 'below_zero';
        } else {
          result.dailyMacdState = dif[last] > dea[last] ? 'bullish' : 'bearish';
        }
      }
    }

    // === 60分钟趋势分析 ===
    if (h60Data && h60Data.closes && h60Data.closes.length > 0) {
      const last = h60Data.closes.length - 1;
      const price = h60Data.closes[last];
      const m150 = h60Data.ma150?.[last];
      const m750 = h60Data.ma750?.[last];
      result.h60Trend = getTrendState(price, m150, m750);

      // 60分钟MACD状态
      const dif = h60Data.macd?.dif;
      const dea = h60Data.macd?.dea;
      if (dif && dea && dif[last] != null && dea[last] != null) {
        if (dif[last] > dea[last] && (last < 1 || dif[last - 1] <= dea[last - 1])) {
          result.h60MacdState = 'golden';
        } else if (dif[last] < dea[last] && (last < 1 || dif[last - 1] >= dea[last - 1])) {
          result.h60MacdState = 'dead';
        } else if (dif[last] > 0 && dea[last] > 0) {
          result.h60MacdState = 'above_zero';
        } else if (dif[last] < 0 && dea[last] < 0) {
          result.h60MacdState = 'below_zero';
        } else {
          result.h60MacdState = dif[last] > dea[last] ? 'bullish' : 'bearish';
        }
      }
    }

    // === 共振等级判定 ===
    const bullishDaily = ['strong_bull', 'bull_correction'].includes(result.dailyTrend);
    const bullishH60 = ['golden', 'above_zero', 'bullish'].includes(result.h60MacdState);
    const bearishDaily = ['strong_bear', 'bear_rally'].includes(result.dailyTrend);
    const bearishH60 = ['dead', 'below_zero', 'bearish'].includes(result.h60MacdState);

    if (bullishDaily && bullishH60) {
      result.resonanceLevel = result.dailyTrend === 'strong_bull' ? 2 : 1;
      result.resonanceDirection = 'bull';
    } else if (bearishDaily && bearishH60) {
      result.resonanceLevel = result.dailyTrend === 'strong_bear' ? 2 : 1;
      result.resonanceDirection = 'bear';
    }

    return result;
  }

  /**
   * 获取共振等级的中文描述
   */
  function getResonanceLabel(multiTF) {
    if (!multiTF || multiTF.resonanceLevel === 0) {
      return { text: '无共振', color: '#8b949e', level: 0 };
    }
    if (multiTF.resonanceDirection === 'bull') {
      if (multiTF.resonanceLevel >= 2) {
        return { text: '⚡强多共振', color: '#ff4444', level: 2 };
      }
      return { text: '📈多头共振', color: '#ff8800', level: 1 };
    }
    if (multiTF.resonanceDirection === 'bear') {
      if (multiTF.resonanceLevel >= 2) {
        return { text: '⚡强空共振', color: '#00aaff', level: 2 };
      }
      return { text: '📉空头共振', color: '#22ccaa', level: 1 };
    }
    return { text: '无共振', color: '#8b949e', level: 0 };
  }

  // ========== 趋势状态 ==========

  function getTrendState(price, ma150, ma750) {
    if (price == null || ma150 == null || ma750 == null) return 'unknown';
    if (price > ma750 && ma150 > ma750) return 'strong_bull';
    if (price > ma750 && ma150 < ma750) return 'bull_correction';
    if (price < ma750 && ma150 > ma750) return 'bear_rally';
    return 'strong_bear';
  }

  const TREND_LABEL = {
    strong_bull:    { text: '强多头', color: '#ff4444' },
    bull_correction:{ text: '牛市回调', color: '#ff8800' },
    bear_rally:     { text: '熊市反弹', color: '#22ccaa' },
    strong_bear:    { text: '强空头', color: '#00aaff' },
    unknown:        { text: '无趋势', color: '#aaaaaa' }
  };

  return { getTrendState, TREND_LABEL, calcSignals, calcSwingPoints, analyzeMultiTimeframe, getResonanceLabel };
})();

if (typeof module !== 'undefined') module.exports = Signals;
