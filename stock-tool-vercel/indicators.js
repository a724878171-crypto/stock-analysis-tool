/**
 * 技术指标计算库
 * 包含: MA, EMA, MACD, RSI, Bollinger Bands, SAR, ATR, ADX/DMI
 */

const Indicators = (() => {

  // ---------- 移动平均线 ----------
  function calcMA(closes, period) {
    const result = new Array(closes.length).fill(null);
    for (let i = period - 1; i < closes.length; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += closes[j];
      result[i] = sum / period;
    }
    return result;
  }

  function calcEMA(closes, period) {
    const result = new Array(closes.length).fill(null);
    const k = 2 / (period + 1);
    let ema = null;
    for (let i = 0; i < closes.length; i++) {
      if (i < period - 1) { result[i] = null; continue; }
      if (i === period - 1) {
        let sum = 0;
        for (let j = 0; j < period; j++) sum += closes[j];
        ema = sum / period;
      } else {
        ema = closes[i] * k + ema * (1 - k);
      }
      result[i] = ema;
    }
    return result;
  }

  // ---------- MACD ----------
  function calcMACD(closes, fast = 12, slow = 26, signal = 9) {
    const emaFast = calcEMA(closes, fast);
    const emaSlow = calcEMA(closes, slow);
    const dif = closes.map((_, i) =>
      emaFast[i] !== null && emaSlow[i] !== null ? emaFast[i] - emaSlow[i] : null
    );

    // DEA (signal line EMA of DIF)
    const dea = new Array(closes.length).fill(null);
    const k = 2 / (signal + 1);
    let deaVal = null;
    let count = 0;
    for (let i = 0; i < closes.length; i++) {
      if (dif[i] === null) continue;
      count++;
      if (count < signal) { dea[i] = null; continue; }
      if (count === signal) {
        let sum = 0;
        let cnt = 0;
        for (let j = i; j >= 0 && cnt < signal; j--, cnt++) sum += dif[j];
        deaVal = sum / signal;
      } else {
        deaVal = dif[i] * k + deaVal * (1 - k);
      }
      dea[i] = deaVal;
    }

    const histogram = closes.map((_, i) =>
      dif[i] !== null && dea[i] !== null ? 2 * (dif[i] - dea[i]) : null
    );

    return { dif, dea, histogram };
  }

  // ---------- RSI ----------
  function calcRSI(closes, period = 14) {
    const result = new Array(closes.length).fill(null);
    if (closes.length < period + 1) return result;

    let avgGain = 0, avgLoss = 0;
    for (let i = 1; i <= period; i++) {
      const change = closes[i] - closes[i - 1];
      if (change > 0) avgGain += change;
      else avgLoss += Math.abs(change);
    }
    avgGain /= period;
    avgLoss /= period;

    result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    for (let i = period + 1; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      const gain = change > 0 ? change : 0;
      const loss = change < 0 ? Math.abs(change) : 0;
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      result[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return result;
  }

  // ---------- Bollinger Bands ----------
  function calcBOLL(closes, period = 20, multiplier = 2) {
    const mid = calcMA(closes, period);
    const upper = new Array(closes.length).fill(null);
    const lower = new Array(closes.length).fill(null);

    for (let i = period - 1; i < closes.length; i++) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += (closes[j] - mid[i]) ** 2;
      const std = Math.sqrt(sum / period);
      upper[i] = mid[i] + multiplier * std;
      lower[i] = mid[i] - multiplier * std;
    }
    return { upper, mid, lower };
  }

  // ---------- ATR ----------
  function calcATR(highs, lows, closes, period = 14) {
    const tr = new Array(closes.length).fill(null);
    for (let i = 1; i < closes.length; i++) {
      tr[i] = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
    }
    const atr = new Array(closes.length).fill(null);
    let sum = 0;
    for (let i = 1; i <= period; i++) sum += tr[i] || 0;
    atr[period] = sum / period;
    for (let i = period + 1; i < closes.length; i++) {
      atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period;
    }
    return atr;
  }

  // ---------- ADX / DMI ----------
  function calcADX(highs, lows, closes, period = 14) {
    const n = closes.length;
    const plusDM = new Array(n).fill(0);
    const minusDM = new Array(n).fill(0);
    const tr = new Array(n).fill(0);

    for (let i = 1; i < n; i++) {
      const upMove = highs[i] - highs[i - 1];
      const downMove = lows[i - 1] - lows[i];
      plusDM[i] = upMove > downMove && upMove > 0 ? upMove : 0;
      minusDM[i] = downMove > upMove && downMove > 0 ? downMove : 0;
      tr[i] = Math.max(
        highs[i] - lows[i],
        Math.abs(highs[i] - closes[i - 1]),
        Math.abs(lows[i] - closes[i - 1])
      );
    }

    // Wilder smoothing
    function wilderSmooth(arr, p) {
      const s = new Array(n).fill(0);
      let sum = 0;
      for (let i = 1; i <= p; i++) sum += arr[i];
      s[p] = sum;
      for (let i = p + 1; i < n; i++) s[i] = s[i - 1] - s[i - 1] / p + arr[i];
      return s;
    }

    const sTR = wilderSmooth(tr, period);
    const sPDM = wilderSmooth(plusDM, period);
    const sMDM = wilderSmooth(minusDM, period);

    const pDI = new Array(n).fill(null);
    const mDI = new Array(n).fill(null);
    const dx = new Array(n).fill(null);

    for (let i = period; i < n; i++) {
      if (sTR[i] === 0) continue;
      pDI[i] = 100 * sPDM[i] / sTR[i];
      mDI[i] = 100 * sMDM[i] / sTR[i];
      const sum = pDI[i] + mDI[i];
      dx[i] = sum === 0 ? 0 : 100 * Math.abs(pDI[i] - mDI[i]) / sum;
    }

    const adx = new Array(n).fill(null);
    let dxSum = 0, dxCount = 0;
    for (let i = period; i < n; i++) {
      if (dx[i] === null) continue;
      dxSum += dx[i];
      dxCount++;
      if (dxCount === period) {
        adx[i] = dxSum / period;
      } else if (dxCount > period) {
        adx[i] = (adx[i - 1] * (period - 1) + dx[i]) / period;
      }
    }

    return { adx, pdi: pDI, mdi: mDI };
  }

  // ---------- KDJ ----------
  function calcKDJ(highs, lows, closes, period = 9) {
    const n = closes.length;
    const k = new Array(n).fill(null);
    const d = new Array(n).fill(null);
    const j = new Array(n).fill(null);

    let kVal = 50, dVal = 50;
    for (let i = period - 1; i < n; i++) {
      let hh = -Infinity, ll = Infinity;
      for (let x = i - period + 1; x <= i; x++) {
        if (highs[x] > hh) hh = highs[x];
        if (lows[x] < ll) ll = lows[x];
      }
      const rsv = hh === ll ? 50 : ((closes[i] - ll) / (hh - ll)) * 100;
      kVal = (2 / 3) * kVal + (1 / 3) * rsv;
      dVal = (2 / 3) * dVal + (1 / 3) * kVal;
      k[i] = kVal;
      d[i] = dVal;
      j[i] = 3 * kVal - 2 * dVal;
    }
    return { k, d, j };
  }

  // 公开接口
  return { calcMA, calcEMA, calcMACD, calcRSI, calcBOLL, calcATR, calcADX, calcKDJ };
})();

if (typeof module !== 'undefined') module.exports = Indicators;
