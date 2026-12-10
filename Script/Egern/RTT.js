export default async function (ctx) {
  // 1. 设定 5 分钟自动更新周期（300,000 毫秒）
  const TTL_MS = 5 * 60 * 1000;
  const nowMs = Date.now();

  // 2. 读取环境变量（支持 POLICY 或 Policy 指定目标策略组，支持 CARRIER_NAME 指定运营商）
  const targetPolicy = String(
    (ctx.env && (ctx.env.POLICY || ctx.env.Policy)) || ''
  ).trim();
  const envCarrier = String((ctx.env && ctx.env.CARRIER_NAME) || '').trim();

  // 3. 识别当前设备物理接入模式（wifi 或 cellular）
  const wifiSsid =
    ctx.device && ctx.device.wifi && ctx.device.wifi.ssid
      ? String(ctx.device.wifi.ssid).trim()
      : '';
  const currentMode = wifiSsid ? 'wifi' : 'cellular';

  // 4. 定义 4 个监测目标（usePolicy 为 true 的国际目标在配置 POLICY 时强制走指定策略组）
  const TARGETS = [
    {
      id: 'cn_direct',
      name: '国内直连',
      tag: '直连基准',
      url: 'https://connect.rom.miui.com/generate_204',
      usePolicy: false,
    },
    {
      id: 'cloudflare',
      name: 'Cloudflare',
      tag: '全球边缘',
      url: 'https://cp.cloudflare.com/generate_204',
      usePolicy: true,
    },
    {
      id: 'google',
      name: 'Google',
      tag: '国际服务',
      url: 'https://www.gstatic.com/generate_204',
      usePolicy: true,
    },
    {
      id: 'github',
      name: 'GitHub',
      tag: '开发托管',
      url: 'https://api.github.com/zen',
      usePolicy: true,
    },
  ];

  // 5. 读取本地 5 分钟缓存快照
  const CACHE_KEY = 'latency_probe_cache_5m';
  let cachedEntry = null;
  try {
    const stored = ctx.storage.getJSON(CACHE_KEY);
    if (
      stored &&
      Array.isArray(stored.results) &&
      stored.results.length === TARGETS.length &&
      typeof stored.fetchedAt === 'number'
    ) {
      cachedEntry = stored;
    }
  } catch (e) {
    cachedEntry = null;
  }

  // 判断触发条件：手动点击运行 / 超过 5 分钟 / 网络环境或 POLICY 环境变量变更
  const isManualRun = !ctx.widgetFamily;
  const isExpired = !cachedEntry || nowMs - cachedEntry.fetchedAt >= TTL_MS;
  const prevMode =
    cachedEntry && cachedEntry.netMode
      ? cachedEntry.netMode
      : cachedEntry && String(cachedEntry.netTag || '').startsWith('Wi-Fi')
        ? 'wifi'
        : 'cellular';
  const isModeChanged = !cachedEntry || prevMode !== currentMode;
  const isSsidChanged =
    currentMode === 'wifi' &&
    cachedEntry &&
    cachedEntry.netTag !== `Wi-Fi · ${wifiSsid}`;
  const isEnvCarrierChanged =
    currentMode === 'cellular' &&
    envCarrier &&
    cachedEntry &&
    cachedEntry.netTag !== envCarrier;
  const cachedPolicy =
    cachedEntry && typeof cachedEntry.policy === 'string' ? cachedEntry.policy : '';
  const isPolicyChanged = !cachedEntry || cachedPolicy !== targetPolicy;

  const shouldFetch =
    isManualRun ||
    isExpired ||
    isModeChanged ||
    isSsidChanged ||
    isEnvCarrierChanged ||
    isPolicyChanged;

  // 6. 解析蜂窝运营商名称（优先环境变量 CARRIER_NAME，其次国内直连接口）
  async function resolveCellularCarrier() {
    if (envCarrier) {
      return envCarrier;
    }
    try {
      const resp = await ctx.http.get(
        'https://qifu-api.baidubce.com/ip/local/geo/v1/district',
        {
          headers: { Accept: 'application/json' },
          timeout: 3000,
        }
      );
      const res = await resp.json();
      const isp = String((res && res.data && (res.data.isp || res.data.owner)) || '').trim();
      if (isp) {
        return isp;
      }
    } catch (e) {
      // 转入第二直连源
    }

    try {
      const resp = await ctx.http.get('https://myip.ipip.net/json', {
        headers: { Accept: 'application/json' },
        timeout: 3000,
      });
      const res = await resp.json();
      const loc = res && res.data && Array.isArray(res.data.location) ? res.data.location : [];
      const rawIsp = String(loc[4] || '').trim();
      if (/移动/.test(rawIsp)) return '中国移动';
      if (/联通/.test(rawIsp)) return '中国联通';
      if (/电信/.test(rawIsp)) return '中国电信';
      if (/广电/.test(rawIsp)) return '中国广电';
      if (rawIsp) return rawIsp;
    } catch (e) {
      // 回退默认文案
    }

    return '蜂窝数据';
  }

  // 7. 并发探测单个目标的连通状态与往返耗时（RTT）
  async function probeTarget(target) {
    const startMs = Date.now();
    const reqOptions = {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Cache-Control': 'no-cache',
      },
      timeout: 4000,
    };
    if (target.usePolicy && targetPolicy) {
      reqOptions.policy = targetPolicy;
    }

    try {
      const resp = await ctx.http.get(target.url, reqOptions);
      const rtt = Math.max(1, Date.now() - startMs);
      const status = resp && typeof resp.status === 'number' ? resp.status : 0;
      if (status > 0 && status < 500) {
        let color = '#34C759'; // 300ms 以内：流畅
        if (rtt > 700) {
          color = '#FF3B30'; // 700ms 以上：高延迟
        } else if (rtt > 300) {
          color = '#FF9500'; // 301~700ms：一般
        }
        return {
          id: target.id,
          name: target.name,
          tag: target.tag,
          ok: true,
          rtt,
          rttText: `${rtt} ms`,
          statusText: `HTTP ${status}`,
          color,
        };
      }
      return {
        id: target.id,
        name: target.name,
        tag: target.tag,
        ok: false,
        rtt: null,
        rttText: '异常',
        statusText: status ? `HTTP ${status}` : '响应错误',
        color: '#FF3B30',
      };
    } catch (e) {
      return {
        id: target.id,
        name: target.name,
        tag: target.tag,
        ok: false,
        rtt: null,
        rttText: '超时',
        statusText: '不可达',
        color: '#FF3B30',
      };
    }
  }

  let activeData = cachedEntry;
  if (shouldFetch) {
    const [freshResults, resolvedNetTag] = await Promise.all([
      Promise.all(TARGETS.map((t) => probeTarget(t))),
      currentMode === 'wifi'
        ? Promise.resolve(`Wi-Fi · ${wifiSsid}`)
        : resolveCellularCarrier(),
    ]);
    activeData = {
      results: freshResults,
      fetchedAt: nowMs,
      netMode: currentMode,
      netTag: resolvedNetTag,
      policy: targetPolicy,
    };
    try {
      ctx.storage.setJSON(CACHE_KEY, activeData);
    } catch (e) {
      // 忽略存储写入异常
    }
  }

  const nextRefreshMs = Math.max(nowMs + 60 * 1000, activeData.fetchedAt + TTL_MS);
  const refreshAfter = new Date(nextRefreshMs).toISOString();

  // 8. 格式化精确的最后检测日期时间
  function formatExactDateTime(ms) {
    const d = new Date(ms);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return {
      full: `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`,
      compact: `${mm}-${dd} ${hh}:${min}:${ss}`,
    };
  }

  const baseNetTag =
    currentMode === 'wifi'
      ? `Wi-Fi · ${wifiSsid}`
      : envCarrier || activeData.netTag || '蜂窝数据';
  const displayTag = targetPolicy ? `${baseNetTag} · ${targetPolicy}` : baseNetTag;

  const lastCheckTime = formatExactDateTime(activeData.fetchedAt);
  const results = activeData.results;
  const okCount = results.filter((r) => r.ok).length;

  let overallColor = '#34C759';
  if (okCount === 0) {
    overallColor = '#FF3B30';
  } else if (okCount < results.length) {
    overallColor = '#FF9500';
  }

  const family = ctx.widgetFamily || 'systemMedium';

  // 9. 小尺寸布局 (systemSmall)
  if (family === 'systemSmall') {
    return {
      type: 'widget',
      refreshAfter,
      padding: 12,
      gap: 6,
      backgroundColor: { light: '#F5F7FA', dark: '#141619' },
      children: [
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 5,
          children: [
            {
              type: 'image',
              src: 'sf-symbol:speedometer',
              width: 12,
              height: 12,
              color: overallColor,
            },
            {
              type: 'text',
              text: targetPolicy ? `延迟 · ${targetPolicy}` : '链路延迟',
              font: { size: 'caption1', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
              maxLines: 1,
              minScale: 0.75,
            },
          ],
        },
        ...results.map((item) => ({
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          children: [
            {
              type: 'text',
              text: item.name,
              font: { size: 'caption2', weight: 'semibold' },
              textColor: { light: '#3A3A3C', dark: '#EBEBF5' },
              maxLines: 1,
            },
            { type: 'spacer' },
            {
              type: 'text',
              text: item.rttText,
              font: { size: 'caption2', weight: 'bold', family: 'Menlo' },
              textColor: item.color,
              maxLines: 1,
            },
          ],
        })),
        { type: 'spacer' },
        {
          type: 'text',
          text: lastCheckTime.compact,
          font: { size: 'caption2', weight: 'medium', family: 'Menlo' },
          textColor: '#8E8E93',
          maxLines: 1,
        },
      ],
    };
  }

  // 10. 构建单个测速子卡片
  function buildCellCard(item) {
    return {
      type: 'stack',
      direction: 'column',
      alignItems: 'start',
      flex: 1,
      padding: [7, 10],
      gap: 3,
      borderRadius: 10,
      backgroundColor: { light: '#FFFFFF', dark: '#1F2227' },
      children: [
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 5,
          children: [
            {
              type: 'image',
              src: 'sf-symbol:circle.fill',
              width: 7,
              height: 7,
              color: item.color,
            },
            {
              type: 'text',
              text: item.name,
              font: { size: 'caption1', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
              maxLines: 1,
              minScale: 0.75,
            },
            { type: 'spacer' },
            {
              type: 'text',
              text: item.tag,
              font: { size: 'caption2', weight: 'medium' },
              textColor: '#8E8E93',
              maxLines: 1,
            },
          ],
        },
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'end',
          children: [
            {
              type: 'text',
              text: item.rttText,
              font: { size: 'subheadline', weight: 'bold', family: 'Menlo' },
              textColor: item.color,
              maxLines: 1,
            },
            { type: 'spacer' },
            {
              type: 'text',
              text: item.statusText,
              font: { size: 'caption2', weight: 'medium', family: 'Menlo' },
              textColor: '#8E8E93',
              maxLines: 1,
            },
          ],
        },
      ],
    };
  }

  // 11. 中尺寸及大尺寸 2x2 网格布局 (systemMedium / systemLarge)
  const row1 = results.slice(0, 2);
  const row2 = results.slice(2, 4);

  return {
    type: 'widget',
    refreshAfter,
    padding: 13,
    gap: 8,
    backgroundColor: { light: '#F5F7FA', dark: '#141619' },
    children: [
      // 顶部状态栏：左侧纯标题与网络/策略标识，右侧最后测速完整日期时间
      {
        type: 'stack',
        direction: 'row',
        alignItems: 'center',
        gap: 5,
        children: [
          {
            type: 'image',
            src: 'sf-symbol:speedometer',
            width: 13,
            height: 13,
            color: overallColor,
          },
          {
            type: 'text',
            text: '链路延迟',
            font: { size: 'subheadline', weight: 'bold' },
            textColor: '#8E8E93',
            maxLines: 1,
          },
          {
            type: 'text',
            text: displayTag,
            font: { size: 'caption2', weight: 'semibold' },
            textColor: '#0A84FF',
            maxLines: 1,
            minScale: 0.65,
          },
          { type: 'spacer' },
          {
            type: 'image',
            src: 'sf-symbol:clock',
            width: 10,
            height: 10,
            color: '#8E8E93',
          },
          {
            type: 'text',
            text: lastCheckTime.full,
            font: { size: 'caption2', weight: 'semibold', family: 'Menlo' },
            textColor: '#8E8E93',
            maxLines: 1,
            minScale: 0.72,
          },
        ],
      },
      // 第一行：国内直连 | Cloudflare
      {
        type: 'stack',
        direction: 'row',
        gap: 8,
        flex: 1,
        children: row1.map((item) => buildCellCard(item)),
      },
      // 第二行：Google | GitHub
      {
        type: 'stack',
        direction: 'row',
        gap: 8,
        flex: 1,
        children: row2.map((item) => buildCellCard(item)),
      },
    ],
  };
}
