/**
 * 板块止盈策略配置
 * 基于历史数据回测分析得出的最优策略
 * 
 * 策略类型:
 *   - none: 无止盈，持有到卖出信号
 *   - fixed: 固定止盈，达到目标涨幅就卖
 *   - trailing: 移动止盈，从最高点回撤一定比例就卖
 */

const SectorStrategies = (() => {

  // ========== 板块分类 ==========
  const SECTORS = {
    // 银行板块 - 慢牛股，长期持有最优
    bank: {
      name: '银行',
      strategy: { type: 'none' },
      description: '银行股波动小、分红稳定，适合长期持有，止盈反而降低收益',
      stocks: [
        'sh601288', // 农业银行
        'sh601398', // 工商银行
        'sh601939', // 建设银行
        'sh601988', // 中国银行
        'sh600036', // 招商银行
        'sh600000', // 浦发银行
        'sh600016', // 民生银行
        'sz000001', // 平安银行
        'sz002142', // 宁波银行
        'sh601166', // 兴业银行
        'sh600015', // 华夏银行
        'sh601229', // 上海银行
        'sh601169', // 北京银行
        'sz000776', // 广发银行
        'sh601009', // 南京银行
        'sh601818', // 光大银行
        'sh600926', // 杭州银行
        'sh601998', // 中信银行
        'sh600908', // 无锡银行
        'sz002839', // 张家港行
        'sh601838', // 成都银行
        'sz002936', // 郑州银行
        'sz002958', // 青农商行
        'sh601577', // 长沙银行
        'sh601128', // 常熟银行
        'sz002807', // 江阴银行
        'sh600919', // 江苏银行
        'sz002948', // 青岛银行
        'sh603323', // 苏农银行
        'sh601860', // 紫金银行
      ]
    },

    // 证券板块 - 高波动，移动止盈效果显著
    broker: {
      name: '证券',
      strategy: { type: 'trailing', drawdown: 0.10 },  // 移动止盈10%回撤（优化：从8%调整，减少正常波动误触发）
      description: '证券股波动巨大，移动止盈10%能捕捉最大涨幅，同时过滤日内正常波动',
      stocks: [
        'sh600958', // 东方证券
        'sh512880', // 证券ETF
        'sh600030', // 中信证券
        'sh601377', // 兴业证券
        'sz000686', // 东北证券
        'sz000783', // 长江证券
        'sz002736', // 国信证券
        'sh600999', // 招商证券
        'sh601688', // 华泰证券
        'sh601211', // 国泰君安
        'sh600837', // 海通证券
        'sh601878', // 浙商证券
        'sh601555', // 东吴证券
        'sz000166', // 申万宏源
        'sh600369', // 西南证券
        'sz002500', // 山西证券
        'sz002673', // 西部证券
        'sh601066', // 中信建投
        'sh601881', // 中国银河
        'sh601162', // 天风证券
        'sh600061', // 国投资本
        'sz000728', // 国元证券
        'sh601696', // 中银证券
        'sz002797', // 第一创业
        'sz000617', // 中油资本
        'sh601990', // 南京证券
        'sz000750', // 国海证券
        'sh600109', // 国金证券
        'sh601788', // 光大证券
        'sh601198', // 东兴证券
      ]
    },

    // 汽车板块 - 分化明显，传统车企固定止盈，新能源移动止盈
    auto_traditional: {
      name: '传统汽车',
      strategy: { type: 'fixed', target: 0.15 },  // 固定止盈15%
      description: '传统车企波动适中，固定止盈15%效果稳定',
      stocks: [
        'sh600104', // 上汽集团
        'sh600733', // 北汽蓝谷（虽是新能源但适合固定止盈）
        'sz000550', // 江铃汽车
        'sh601633', // 长城汽车
        'sz000625', // 长安汽车
        'sh601238', // 广汽集团 → 特殊：用移动5%
        'sz000800', // 一汽解放
        'sh600166', // 福田汽车
        'sh600006', // 东风汽车
        'sz000957', // 中通客车
        'sh600609', // 金杯汽车
        'sz000927', // 中国铁物
      ]
    },

    auto_newenergy: {
      name: '新能源汽车',
      strategy: { type: 'trailing', drawdown: 0.08 },  // 移动止盈8%
      description: '新能源汽车波动大，需要紧密跟踪，移动止盈8%能大幅减少亏损',
      stocks: [
        'sz002594', // 比亚迪
        'sh600418', // 江淮汽车
        'sh601127', // 赛力斯
        'sz002920', // 德赛西威
        'sz300750', // 宁德时代
        'sz300014', // 亿纬锂能
        'sz002074', // 国轩高科
        'sz300207', // 欣旺达
        'sz002812', // 恩捷股份
        'sh688005', // 容百科技
        'sh688006', // 杭可科技
        'sz300073', // 当升科技
        'sz300568', // 星源材质
        'sz002340', // 格林美
        'sz002850', // 科达利
        'sz300919', // 中伟股份
        'sz300274', // 阳光电源
        'sz002459', // 晶澳科技
        'sh601012', // 隆基绿能
        'sz300763', // 锦浪科技
      ]
    },

    // 特殊配置 - 需要特殊策略的个股
    special: {
      name: '特殊配置',
      stocks: {
        'sh601238': { strategy: { type: 'trailing', drawdown: 0.05 }, description: '广汽集团：移动止盈5%最优' },
      }
    },

    // 科技板块 - 高波动，移动止盈
    tech: {
      name: '科技',
      strategy: { type: 'trailing', drawdown: 0.10 },  // 移动止盈10%回撤
      description: '科技股波动较大，移动止盈10%平衡收益和风险',
      stocks: [
        'sz000063', // 中兴通讯
        'sh600703', // 三安光电
        'sz002415', // 海康威视
        'sz000725', // 京东方A
        'sz002049', // 紫光国微
        'sh688981', // 中芯国际
        'sz002230', // 科大讯飞
        'sz300496', // 中科创达
        'sh688111', // 金山办公
        'sz300059', // 东方财富
        'sz002475', // 立讯精密
        'sz300433', // 蓝思科技
        'sz002241', // 歌尔股份
        'sz002236', // 大华股份
        'sz300760', // 迈瑞医疗
        'sz300124', // 汇川技术
        'sz002371', // 北方华创
        'sh688012', // 中微公司
        'sh688008', // 澜起科技
        'sz300782', // 卓胜微
      ]
    },

    // 消费板块 - 稳健，固定止盈
    consumer: {
      name: '消费',
      strategy: { type: 'fixed', target: 0.20 },  // 固定止盈20%
      description: '消费股业绩稳定，固定止盈20%效果较好',
      stocks: [
        'sh600519', // 贵州茅台
        'sz000858', // 五粮液
        'sz000568', // 泸州老窖
        'sh600887', // 伊利股份
        'sz002714', // 牧原股份
        'sz000895', // 双汇发展
        'sh603288', // 海天味业
        'sz002304', // 洋河股份
        'sz000596', // 古井贡酒
        'sh600809', // 山西汾酒
        'sz002557', // 洽洽食品
        'sz000661', // 长春高新
        'sz300015', // 爱尔眼科
        'sh600276', // 恒瑞医药
        'sz000538', // 云南白药
        'sz002007', // 华兰生物
        'sh600436', // 片仔癀
        'sz000651', // 格力电器
        'sz000333', // 美的集团
        'sh600690', // 海尔智家
        'sh600300', // 维维股份
      ]
    },

    // 创新药板块 - 波动大，移动止盈
    pharma_innovative: {
      name: '创新药',
      strategy: { type: 'trailing', drawdown: 0.10 },  // 移动止盈10%回撤
      description: '创新药受政策影响大、波动剧烈，需要紧密跟踪',
      stocks: [
        'sh600276', // 恒瑞医药
        'sz300015', // 爱尔眼科
        'sz000661', // 长春高新
        'sz300347', // 泰格医药
        'sz300003', // 乐普医疗
        'sz300122', // 智飞生物
        'sz002821', // 凯莱英
        'sz300759', // 康龙化成
        'sh688180', // 君实生物
        'sh688185', // 康希诺
        'sh688276', // 百济神州
        'sz300601', // 康泰生物
        'sh600196', // 复星医药
        'sz300142', // 沃森生物
      ]
    },

    // 传统药/中药板块 - 稳健，固定止盈
    pharma_traditional: {
      name: '传统药/中药',
      strategy: { type: 'fixed', target: 0.15 },  // 固定止盈15%
      description: '传统药/中药业绩稳定，固定止盈效果更好',
      stocks: [
        'sz002007', // 华兰生物
        'sh600436', // 片仔癀
        'sz000538', // 云南白药
        'sz000963', // 华东医药
        'sh600867', // 通化东宝
        'sz002422', // 科伦药业
        'sh600085', // 同仁堂
        'sz000423', // 东阿阿胶
        'sh600566', // 济川药业
        'sz000999', // 华润三九
      ]
    },

    // 新能源板块 - 光伏风电，移动止盈
    newenergy: {
      name: '新能源',
      strategy: { type: 'trailing', drawdown: 0.10 },  // 移动止盈10%回撤
      description: '新能源板块波动大，政策敏感，移动止盈10%效果好',
      stocks: [
        'sh601012', // 隆基绿能
        'sz002459', // 晶澳科技
        'sz300274', // 阳光电源
        'sz300763', // 锦浪科技
        'sz002129', // 中环股份
        'sz002506', // 协鑫集成
        'sh688599', // 天合光能
        'sh601877', // 正泰电器
        'sz000591', // 太阳能
        'sz300118', // 东方日升
        'sh600905', // 三峡能源
        'sh601016', // 节能风电
        'sz000690', // 宝新能源
        'sz002531', // 天顺风能
        'sz002202', // 金风科技
        'sh600163', // 中闽能源
        'sh600025', // 华能水电
        'sh600900', // 长江电力
        'sh601985', // 中国核电
        'sh600011', // 华能国际
      ]
    },

    // 房地产板块 - 高风险，严格止盈
    realestate: {
      name: '房地产',
      strategy: { type: 'trailing', drawdown: 0.08 },  // 移动止盈8%回撤
      description: '房地产板块风险高，需要严格移动止盈控制风险',
      stocks: [
        'sh600048', // 保利发展
        'sz000002', // 万科A
        'sz001979', // 招商蛇口
        'sh600606', // 绿地控股
        'sz000069', // 华侨城A
        'sz000031', // 大悦城
        'sh600340', // 华夏幸福
        'sz002146', // 荣盛发展
        'sh600383', // 金地集团
        'sz000402', // 金融街
        'sh601155', // 新城控股
        'sz000656', // 金科股份
        'sz000671', // 阳光城
        'sh600325', // 华发股份
        'sz002244', // 滨江集团
        'sh600208', // 新湖中宝
        'sz000961', // 中南建设
        'sh600185', // 格力地产
        'sz000718', // 苏宁环球
        'sh600663', // 陆家嘴
      ]
    },

    // 保险板块 - 类似银行，长期持有
    insurance: {
      name: '保险',
      strategy: { type: 'none' },
      description: '保险股与银行类似，适合长期持有',
      stocks: [
        'sh601318', // 中国平安
        'sh601628', // 中国人寿
        'sh601336', // 新华保险
        'sh601601', // 中国太保
        'sh601319', // 中国人保
        'sz000627', // 天茂集团
      ]
    },

    // 军工板块 - 波动大，移动止盈
    military: {
      name: '军工',
      strategy: { type: 'trailing', drawdown: 0.10 },  // 移动止盈10%回撤
      description: '军工股受事件驱动，波动大，需要移动止盈',
      stocks: [
        'sh600893', // 航发动力
        'sz000768', // 中航西飞
        'sh601989', // 中国重工
        'sh600760', // 中航沈飞
        'sh601698', // 中国卫通
        'sz002179', // 中航光电
        'sz000738', // 航发控制
        'sz002013', // 中航机电
        'sh600879', // 航天电子
        'sh600118', // 中国卫星
        'sz000901', // 航天科技
        'sh600150', // 中国船舶
        'sh601890', // 亚星锚链
        'sz000099', // 中信海直
        'sh600862', // 中航高科
        'sz002414', // 高德红外
        'sz002025', // 航天电器
        'sz000687', // 华讯方舟
        'sh600316', // 洪都航空
        'sh600038', // 中直股份
      ]
    },

    // 锂电金属板块 - 波动巨大，紧密止盈
    metal_lithium: {
      name: '锂电金属',
      strategy: { type: 'trailing', drawdown: 0.08 },  // 移动止盈8%回撤（波动大，需紧密跟踪）
      description: '锂电相关金属波动剧烈，需要严格的移动止盈控制风险',
      stocks: [
        'sz002466', // 天齐锂业
        'sz002460', // 赣锋锂业
        'sz002756', // 永兴材料
        'sz002240', // 盛新锂能
        'sz300618', // 寒锐钴业
        'sh603799', // 华友钴业
      ]
    },

    // 传统有色金属板块 - 周期股，移动止盈
    metal_traditional: {
      name: '传统有色',
      strategy: { type: 'trailing', drawdown: 0.12 },  // 移动止盈12%回撤
      description: '传统有色金属是周期股，移动止盈12%适合',
      stocks: [
        'sh601600', // 中国铝业
        'sz000630', // 铜陵有色
        'sz000060', // 中金岭南
        'sh600362', // 江西铜业
        'sz000831', // 五矿稀土
        'sh600111', // 北方稀土
        'sz000758', // 中色股份
        'sh601899', // 紫金矿业
        'sz000688', // 国城矿业
        'sh600547', // 山东黄金
        'sh600489', // 中金黄金
        'sz002155', // 湖南黄金
        'sz000975', // 银泰黄金
        'sz002171', // 楚江新材
      ]
    },

    // 钢铁煤炭板块 - 周期股，固定止盈
    steel_coal: {
      name: '钢铁煤炭',
      strategy: { type: 'fixed', target: 0.15 },  // 固定止盈15%
      description: '钢铁煤炭是传统周期股，固定止盈15%较稳妥',
      stocks: [
        'sh600019', // 宝钢股份
        'sz000898', // 鞍钢股份
        'sz000709', // 河钢股份
        'sh600010', // 包钢股份
        'sz000825', // 太钢不锈
        'sh600022', // 山东钢铁
        'sz000932', // 华菱钢铁
        'sh600507', // 方大特钢
        'sh601003', // 柳钢股份
        'sh601005', // 重庆钢铁
        'sh601088', // 中国神华
        'sh601898', // 中煤能源
        'sz000983', // 西山煤电
        'sz000937', // 冀中能源
        'sz601001', // 大同煤业
        'sh600188', // 兖矿能源
        'sh600546', // 山煤国际
        'sz000780', // 平庄能源
        'sz000552', // 靖远煤电
        'sh600395', // 盘江股份
      ]
    },

    // ETF宽基板块 - 波动较小，固定止盈
    etf_broad: {
      name: 'ETF宽基',
      strategy: { type: 'fixed', target: 0.12 },  // 固定止盈12%
      description: '宽基ETF波动较小，固定止盈12%效果稳定',
      stocks: [
        'sh510300', // 沪深300ETF
        'sh510050', // 上证50ETF
        'sh510500', // 中证500ETF
        'sz159919', // 沪深300ETF
        'sz159915', // 创业板ETF
        'sh512100', // 中证1000ETF
        'sh510330', // 华夏沪深300ETF
        'sh588000', // 科创50ETF
        'sh588080', // 科创板50ETF
      ]
    },

    // ETF行业板块 - 波动较大，移动止盈
    etf_sector: {
      name: 'ETF行业',
      strategy: { type: 'trailing', drawdown: 0.10 },  // 移动止盈10%回撤
      description: '行业ETF波动较大，移动止盈10%效果好',
      stocks: [
        'sh512880', // 证券ETF
        'sh512000', // 券商ETF
        'sh512010', // 医药ETF
        'sh512660', // 军工ETF
        'sh512800', // 银行ETF
        'sh515030', // 新能源车ETF
        'sh515790', // 光伏ETF
        'sz159813', // 芯片ETF
        'sz159995', // 芯片ETF
        'sh512480', // 半导体ETF
        'sh512760', // 新能源车ETF
        'sh516160', // 新能源ETF
      ]
    }
  };

  // ========== 股票板块映射 ==========
  // 建立股票代码到板块的快速映射
  const stockToSector = {};
  for (const [sectorKey, sectorData] of Object.entries(SECTORS)) {
    if (sectorData.stocks && Array.isArray(sectorData.stocks)) {
      for (const stock of sectorData.stocks) {
        stockToSector[stock] = sectorKey;
      }
    }
  }

  // ========== 获取股票策略 ==========
  /**
   * 获取指定股票的推荐止盈策略
   * @param {string} code - 股票代码，如 sh601288
   * @returns {object} { strategy, sectorName, description }
   */
  function getStrategy(code) {
    // 1. 先检查是否有特殊配置
    if (SECTORS.special.stocks[code]) {
      const special = SECTORS.special.stocks[code];
      return {
        strategy: special.strategy,
        sectorName: '特殊配置',
        description: special.description
      };
    }

    // 2. 查找所属板块
    const sectorKey = stockToSector[code];
    if (sectorKey && SECTORS[sectorKey]) {
      const sector = SECTORS[sectorKey];
      return {
        strategy: sector.strategy,
        sectorName: sector.name,
        description: sector.description
      };
    }

    // 3. 默认策略：移动止盈10%
    return {
      strategy: { type: 'trailing', drawdown: 0.10 },
      sectorName: '未分类',
      description: '默认策略：移动止盈10%回撤，适用于大多数股票'
    };
  }

  // ========== 获取板块信息 ==========
  function getSectorInfo(sectorKey) {
    return SECTORS[sectorKey] || null;
  }

  // ========== 获取所有板块 ==========
  function getAllSectors() {
    return Object.keys(SECTORS).filter(k => k !== 'special').map(key => ({
      key,
      name: SECTORS[key].name,
      strategy: SECTORS[key].strategy,
      description: SECTORS[key].description,
      stockCount: SECTORS[key].stocks ? SECTORS[key].stocks.length : 0
    }));
  }

  // ========== 策略描述 ==========
  function getStrategyText(strategy) {
    if (!strategy) return '无';
    switch (strategy.type) {
      case 'none':
        return '无止盈（长期持有）';
      case 'fixed':
        return `固定止盈 ${(strategy.target * 100).toFixed(0)}%`;
      case 'trailing':
        return `移动止盈 ${(strategy.drawdown * 100).toFixed(0)}% 回撤`;
      default:
        return '未知策略';
    }
  }

  // ========== 策略颜色 ==========
  function getStrategyColor(strategy) {
    if (!strategy) return '#8b949e';
    switch (strategy.type) {
      case 'none':
        return '#58a6ff';  // 蓝色 - 长期持有
      case 'fixed':
        return '#f0883e';  // 橙色 - 固定止盈
      case 'trailing':
        return '#a371f7';  // 紫色 - 移动止盈
      default:
        return '#8b949e';
    }
  }

  // ========== 动态止盈（根据当前浮盈调整策略）==========
  /**
   * 获取动态调整后的止盈策略
   * 浮盈越大，止盈参数越紧，保护利润
   * @param {string} code - 股票代码
   * @param {number} currentGain - 当前浮盈比例（如0.15表示15%）
   * @returns {object} 调整后的策略
   */
  function getDynamicStrategy(code, currentGain = 0) {
    const baseInfo = getStrategy(code);
    const baseStrategy = baseInfo.strategy;
    
    // 如果是无止盈策略或固定止盈，不做动态调整
    if (baseStrategy.type !== 'trailing') {
      return baseInfo;
    }
    
    let adjustedDrawdown = baseStrategy.drawdown;
    let note = '';
    
    // 浮盈超过30%，收紧到原来的50%
    if (currentGain >= 0.30) {
      adjustedDrawdown = baseStrategy.drawdown * 0.5;
      note = '（浮盈>30%，收紧50%）';
    }
    // 浮盈超过20%，收紧到原来的70%
    else if (currentGain >= 0.20) {
      adjustedDrawdown = baseStrategy.drawdown * 0.7;
      note = '（浮盈>20%，收紧30%）';
    }
    // 浮盈超过10%，收紧到原来的85%
    else if (currentGain >= 0.10) {
      adjustedDrawdown = baseStrategy.drawdown * 0.85;
      note = '（浮盈>10%，收紧15%）';
    }
    
    return {
      ...baseInfo,
      strategy: {
        type: 'trailing',
        drawdown: Math.round(adjustedDrawdown * 100) / 100  // 保留2位小数
      },
      dynamicNote: note
    };
  }

  // ========== 阶梯止盈配置 ==========
  const LADDER_STRATEGIES = {
    // 科技股阶梯止盈
    tech: [
      { gain: 0.10, sellRatio: 0.3, description: '涨10%卖30%' },
      { gain: 0.20, sellRatio: 0.3, description: '涨20%再卖30%' },
      { gain: 0.30, sellRatio: 0.4, description: '涨30%清仓' },
    ],
    // 证券股阶梯止盈（波动更大）
    broker: [
      { gain: 0.15, sellRatio: 0.25, description: '涨15%卖25%' },
      { gain: 0.30, sellRatio: 0.35, description: '涨30%再卖35%' },
      { gain: 0.50, sellRatio: 0.40, description: '涨50%清仓' },
    ],
    // 消费股阶梯止盈（稳健）
    consumer: [
      { gain: 0.08, sellRatio: 0.25, description: '涨8%卖25%' },
      { gain: 0.15, sellRatio: 0.35, description: '涨15%再卖35%' },
      { gain: 0.25, sellRatio: 0.40, description: '涨25%清仓' },
    ],
  };

  // ========== 板块多周期共振配置 ==========
  // 基于研究报告：不同板块适合不同的多周期组合
  // 核心逻辑：大周期定方向 + 中周期确认动量 + 小周期精准入场

  const SECTOR_TIMEFRAME_CONFIG = {
    // 银行/保险：慢牛股，日线+周线定方向，60分钟入场
    bank: {
      name: '银行',
      primary: 102,     // 周线定大方向
      secondary: 101,   // 日线确认动量
      entry: 60,        // 60分钟入场
      description: '周线+日线+60分钟 — 适合慢牛股，大周期过滤假信号',
      signalBoost: 1,   // 共振额外加分倍数（银行保守）
      resonanceThreshold: 'conservative'  // 保守模式：需要更强共振
    },
    insurance: {
      name: '保险',
      primary: 102, secondary: 101, entry: 60,
      description: '周线+日线+60分钟 — 与银行类似，注重大趋势',
      signalBoost: 1,
      resonanceThreshold: 'conservative'
    },

    // 证券：高波动，日线+60分钟+15分钟 是黄金组合
    broker: {
      name: '证券',
      primary: 101,     // 日线定大方向
      secondary: 60,    // 60分钟确认中期动量
      entry: 15,        // 15分钟精准入场
      description: '日线+60分钟+15分钟 — 证券高波动，三级共振胜率68-72%',
      signalBoost: 1.5, // 共振信号更有价值
      resonanceThreshold: 'aggressive'  // 激进模式：部分共振也有效
    },

    // 科技：波动大，日线+60分钟+15分钟
    tech: {
      name: '科技',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 科技股适合三级共振，配合MACD零轴',
      signalBoost: 1.5,
      resonanceThreshold: 'normal'
    },

    // 新能源汽车：波动大，紧密跟踪
    auto_newenergy: {
      name: '新能源汽车',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 波动大，需三级共振过滤噪音',
      signalBoost: 1.5,
      resonanceThreshold: 'normal'
    },

    // 传统汽车：波动适中
    auto_traditional: {
      name: '传统汽车',
      primary: 101, secondary: 60, entry: 30,
      description: '日线+60分钟+30分钟 — 波动适中，30分钟入场降低频率',
      signalBoost: 1,
      resonanceThreshold: 'normal'
    },

    // 消费：稳健型
    consumer: {
      name: '消费',
      primary: 101, secondary: 60, entry: 30,
      description: '日线+60分钟+30分钟 — 消费股稳健，中等频率交易',
      signalBoost: 1,
      resonanceThreshold: 'conservative'
    },

    // 创新药：波动大，政策敏感
    pharma_innovative: {
      name: '创新药',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 政策敏感，需快速响应',
      signalBoost: 1.5,
      resonanceThreshold: 'normal'
    },

    // 传统药/中药：稳健
    pharma_traditional: {
      name: '传统药/中药',
      primary: 101, secondary: 60, entry: 30,
      description: '日线+60分钟+30分钟 — 业绩稳定，放宽入场周期',
      signalBoost: 1,
      resonanceThreshold: 'conservative'
    },

    // 新能源：政策敏感，波动大
    newenergy: {
      name: '新能源',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 政策驱动，需三级共振确认',
      signalBoost: 1.5,
      resonanceThreshold: 'normal'
    },

    // 房地产：高风险
    realestate: {
      name: '房地产',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 高风险板块，严格三级过滤',
      signalBoost: 2,   // 共振信号加分更多（没共振就别买）
      resonanceThreshold: 'strict'  // 严格模式：必须强共振
    },

    // 军工：事件驱动
    military: {
      name: '军工',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 事件驱动，快速入场',
      signalBoost: 1.5,
      resonanceThreshold: 'normal'
    },

    // 锂电金属：暴涨暴跌
    metal_lithium: {
      name: '锂电金属',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 暴涨暴跌，必须三级共振',
      signalBoost: 2,
      resonanceThreshold: 'strict'
    },

    // 传统有色：周期股
    metal_traditional: {
      name: '传统有色',
      primary: 101, secondary: 60, entry: 30,
      description: '日线+60分钟+30分钟 — 周期股，中等频率',
      signalBoost: 1,
      resonanceThreshold: 'normal'
    },

    // 钢铁煤炭：传统周期
    steel_coal: {
      name: '钢铁煤炭',
      primary: 101, secondary: 60, entry: 30,
      description: '日线+60分钟+30分钟 — 传统周期，不宜频繁交易',
      signalBoost: 1,
      resonanceThreshold: 'conservative'
    },

    // ETF宽基：波动小
    etf_broad: {
      name: 'ETF宽基',
      primary: 101, secondary: 60, entry: 30,
      description: '日线+60分钟+30分钟 — 宽基ETF波动小，共振过滤噪音',
      signalBoost: 1,
      resonanceThreshold: 'conservative'
    },

    // ETF行业：波动较大
    etf_sector: {
      name: 'ETF行业',
      primary: 101, secondary: 60, entry: 15,
      description: '日线+60分钟+15分钟 — 行业ETF波动大，适合三级共振',
      signalBoost: 1.5,
      resonanceThreshold: 'normal'
    }
  };

  // 默认多周期配置（未分类股票）
  const DEFAULT_TIMEFRAME_CONFIG = {
    name: '默认',
    primary: 101,     // 日线
    secondary: 60,    // 60分钟
    entry: 15,        // 15分钟
    description: '日线+60分钟+15分钟 — 通用三级共振策略',
    signalBoost: 1,
    resonanceThreshold: 'normal'
  };

  /**
   * 获取股票推荐的多周期组合
   * @param {string} code - 股票代码
   * @returns {object} { primary, secondary, entry, description, signalBoost, resonanceThreshold, sectorName }
   */
  function getTimeframeConfig(code) {
    const sectorKey = stockToSector[code];
    if (sectorKey && SECTOR_TIMEFRAME_CONFIG[sectorKey]) {
      return { ...SECTOR_TIMEFRAME_CONFIG[sectorKey], sectorKey };
    }
    return { ...DEFAULT_TIMEFRAME_CONFIG, sectorKey: null };
  }

  /**
   * 获取多周期配置的中文说明
   */
  function getTimeframeText(config) {
    if (!config) return '无';
    const PERIOD_NAMES = { 1: '1分', 5: '5分', 15: '15分', 30: '30分', 60: '60分', 101: '日线', 102: '周线', 103: '月线' };
    return `${PERIOD_NAMES[config.primary] || '?'} + ${PERIOD_NAMES[config.secondary] || '?'} + ${PERIOD_NAMES[config.entry] || '?'}`;
  }

  /**
   * 获取所有板块的多周期配置汇总
   */
  function getAllTimeframeConfigs() {
    return Object.entries(SECTOR_TIMEFRAME_CONFIG).map(([key, cfg]) => ({
      sectorKey: key,
      ...cfg
    }));
  }

  /**
   * 获取阶梯止盈建议
   * @param {string} code - 股票代码
   * @param {number} currentGain - 当前浮盈比例
   * @returns {object|null} 阶梯止盈建议
   */
  function getLadderSuggestion(code, currentGain) {
    const sectorKey = stockToSector[code];
    const ladder = LADDER_STRATEGIES[sectorKey];
    
    if (!ladder) return null;
    
    for (const step of ladder) {
      if (currentGain >= step.gain) {
        return {
          suggest: step.description,
          sellRatio: step.sellRatio,
          gainLevel: step.gain
        };
      }
    }
    
    return null;
  }

  // ========== 导出 ==========
  return {
    SECTORS,
    getStrategy,
    getDynamicStrategy,
    getLadderSuggestion,
    getSectorInfo,
    getAllSectors,
    getStrategyText,
    getStrategyColor,
    getTimeframeConfig,
    getTimeframeText,
    getAllTimeframeConfigs,
    SECTOR_TIMEFRAME_CONFIG,
    DEFAULT_TIMEFRAME_CONFIG
  };

})();

if (typeof module !== 'undefined') module.exports = SectorStrategies;
