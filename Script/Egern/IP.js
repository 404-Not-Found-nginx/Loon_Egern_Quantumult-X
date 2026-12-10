export default async function (ctx) {
  // 1. 可信度权重配置表（仅在代码内部生效，weight 数值越大优先级越高）
  const SOURCE_WEIGHTS = [
    { id: 'ipinfo',   label: 'ipinfo',    weight: 100, enabled: true },
    { id: 'ipapi',    label: 'ipapi.co',  weight: 85,  enabled: true },
    { id: 'ip_api',   label: 'ip-api',    weight: 75,  enabled: true },
    { id: 'ipsb',     label: 'IP.SB',     weight: 60,  enabled: true },
    { id: 'cf_local', label: 'CF+本地库', weight: 10,  enabled: true },
  ];

  // 2. 设定 10 分钟自动更新周期（600,000 毫秒）
  const TTL_MS = 10 * 60 * 1000;
  const nowMs = Date.now();

  // 3. 识别当前设备物理接入网络类型（用于状态展示及网络切换即时刷新）
  const wifiSsid =
    ctx.device && ctx.device.wifi && ctx.device.wifi.ssid
      ? String(ctx.device.wifi.ssid).trim()
      : '';
  const netTag = wifiSsid ? `Wi-Fi · ${wifiSsid}` : '蜂窝数据';

  // 4. 读取本地 10 分钟缓存快照
  const CACHE_KEY = 'ip_detail_weighted_cache_10m';
  let cachedEntry = null;
  try {
    const stored = ctx.storage.getJSON(CACHE_KEY);
    if (stored && stored.info && typeof stored.fetchedAt === 'number') {
      cachedEntry = stored;
    }
  } catch (e) {
    cachedEntry = null;
  }

  // 判断触发条件：手动点击运行 / 超过 10 分钟 / 物理网络环境变更
  const isManualRun = !ctx.widgetFamily;
  const isExpired = !cachedEntry || nowMs - cachedEntry.fetchedAt >= TTL_MS;
  const isNetworkChanged = !cachedEntry || cachedEntry.netTag !== netTag;
  const shouldFetch = isManualRun || isExpired || isNetworkChanged;

  // 5. 辅助格式化函数
  function codeToFlagEmoji(code) {
    if (!code || !/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') {
      return '🌐';
    }
    const first = 127397 + code.charCodeAt(0);
    const second = 127397 + code.charCodeAt(1);
    return String.fromCodePoint(first, second);
  }

  function codeToZhCountry(code, fallbackName) {
    if (!code || !/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') {
      return fallbackName || '未知地区';
    }
    try {
      const displayNames = new Intl.DisplayNames(['zh-Hans'], { type: 'region' });
      return displayNames.of(code) || fallbackName || code;
    } catch (e) {
      return fallbackName || code;
    }
  }

  function formatCoords(lat, lon) {
    if (
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      Number.isNaN(lat) ||
      Number.isNaN(lon)
    ) {
      return '';
    }
    const latDir = lat >= 0 ? 'N' : 'S';
    const lonDir = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
  }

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

  // 6. 各数据源独立探测实现
  const fetchHandlers = {
    ipinfo: async () => {
      const resp = await ctx.http.get('https://ipinfo.io/json', {
        headers: { Accept: 'application/json' },
        timeout: 4500,
      });
      const data = await resp.json();
      if (!data || !data.ip || data.bogon) return null;
      let asnStr = '';
      let ispStr = String(data.org || '').trim();
      const orgMatch = ispStr.match(/^(AS\d+)\s+(.+)$/i);
      if (orgMatch) {
        asnStr = orgMatch[1].toUpperCase();
        ispStr = orgMatch[2].trim();
      }
      let coordsStr = '';
      if (typeof data.loc === 'string' && data.loc.includes(',')) {
        const [latRaw, lonRaw] = data.loc.split(',');
        coordsStr = formatCoords(Number(latRaw), Number(lonRaw));
      }
      return {
        ip: String(data.ip).trim(),
        countryCode: String(data.country || '').trim().toUpperCase(),
        countryZh: '',
        region: String(data.region || '').trim(),
        city: String(data.city || '').trim(),
        asn: asnStr,
        isp: ispStr,
        timezone: String(data.timezone || '').trim(),
        coords: coordsStr,
      };
    },

    ipapi: async () => {
      const resp = await ctx.http.get('https://ipapi.co/json/', {
        headers: { 'User-Agent': 'curl/8.0.0', Accept: 'application/json' },
        timeout: 4500,
      });
      const data = await resp.json();
      if (!data || !data.ip || data.error) return null;
      return {
        ip: String(data.ip).trim(),
        countryCode: String(data.country_code || '').trim().toUpperCase(),
        countryZh: '',
        region: String(data.region || '').trim(),
        city: String(data.city || '').trim(),
        asn: data.asn ? String(data.asn).toUpperCase() : '',
        isp: String(data.org || '').trim(),
        timezone: String(data.timezone || '').trim(),
        coords: formatCoords(Number(data.latitude), Number(data.longitude)),
      };
    },

    ip_api: async () => {
      const resp = await ctx.http.get('http://ip-api.com/json/?lang=zh-CN', {
        headers: { Accept: 'application/json' },
        timeout: 4500,
      });
      const data = await resp.json();
      if (!data || data.status !== 'success' || !data.query) return null;
      let asnStr = '';
      const asRaw = String(data.as || '').trim();
      const asMatch = asRaw.match(/^(AS\d+)/i);
      if (asMatch) {
        asnStr = asMatch[1].toUpperCase();
      }
      return {
        ip: String(data.query).trim(),
        countryCode: String(data.countryCode || '').trim().toUpperCase(),
        countryZh: String(data.country || '').trim(),
        region: String(data.regionName || '').trim(),
        city: String(data.city || '').trim(),
        asn: asnStr,
        isp: String(data.isp || data.org || '').trim(),
        timezone: String(data.timezone || '').trim(),
        coords: formatCoords(Number(data.lat), Number(data.lon)),
      };
    },

    ipsb: async () => {
      const resp = await ctx.http.get('https://api.ip.sb/geoip', {
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
        timeout: 4500,
      });
      const data = await resp.json();
      if (!data || !data.ip) return null;
      return {
        ip: String(data.ip).trim(),
        countryCode: String(data.country_code || '').trim().toUpperCase(),
        countryZh: '',
        region: String(data.region || '').trim(),
        city: String(data.city || '').trim(),
        asn: data.asn ? `AS${data.asn}` : '',
        isp: String(data.asn_organization || data.isp || '').trim(),
        timezone: String(data.timezone || '').trim(),
        coords: formatCoords(Number(data.latitude), Number(data.longitude)),
      };
    },

    cf_local: async () => {
      const resp = await ctx.http.get('https://1.1.1.1/cdn-cgi/trace', {
        timeout: 4500,
      });
      const text = await resp.text();
      const ipMatch = text.match(/^ip=(.+)$/m);
      const locMatch = text.match(/^loc=(.+)$/m);
      if (!ipMatch || !ipMatch[1]) return null;
      const fallbackIp = ipMatch[1].trim();
      let localGeo = {};
      try {
        localGeo = ctx.lookupIP(fallbackIp) || {};
      } catch (e) {
        localGeo = {};
      }
      const cCode = String(
        localGeo.country || (locMatch && locMatch[1] !== 'XX' ? locMatch[1] : '')
      )
        .trim()
        .toUpperCase();
      return {
        ip: fallbackIp,
        countryCode: cCode,
        countryZh: '',
        region: '',
        city: '',
        asn: localGeo.asn ? `AS${localGeo.asn}` : '',
        isp: String(localGeo.organization || '').trim(),
        timezone: '',
        coords: '',
      };
    },
  };

  // 7. 按可信度权重降序执行探测与自动回落（界面仅记录纯数据源名称）
  async function fetchByCredibilityWeight() {
    const rankedSources = SOURCE_WEIGHTS
      .filter((item) => item && item.enabled)
      .sort((a, b) => Number(b.weight) - Number(a.weight));

    for (const src of rankedSources) {
      const handler = fetchHandlers[src.id];
      if (!handler) continue;
      try {
        const result = await handler();
        if (result && result.ip) {
          result.source = src.label;
          return result;
        }
      } catch (e) {
        // 当前权重源失败或被拦截，自动回落至下一权重源
      }
    }
    return null;
  }

  // 8. 执行探测并持久化缓存（失败时保留已有历史缓存）
  let activeData = cachedEntry;
  if (shouldFetch) {
    const freshInfo = await fetchByCredibilityWeight();
    if (freshInfo) {
      activeData = {
        info: freshInfo,
        fetchedAt: nowMs,
        netTag,
      };
      try {
        ctx.storage.setJSON(CACHE_KEY, activeData);
      } catch (e) {
        // 忽略存储写入异常
      }
    }
  }

  const nextRefreshMs = activeData
    ? Math.max(nowMs + 60 * 1000, activeData.fetchedAt + TTL_MS)
    : nowMs + TTL_MS;
  const refreshAfter = new Date(nextRefreshMs).toISOString();

  // 9. 异常状态视图
  if (!activeData || !activeData.info) {
    return {
      type: 'widget',
      refreshAfter,
      padding: 16,
      gap: 8,
      backgroundColor: { light: '#F5F7FA', dark: '#141619' },
      children: [
        {
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 6,
          children: [
            {
              type: 'image',
              src: 'sf-symbol:exclamationmark.triangle.fill',
              width: 15,
              height: 15,
              color: '#FF3B30',
            },
            {
              type: 'text',
              text: '出口 IP 探测失败',
              font: { size: 'subheadline', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
            },
          ],
        },
        {
          type: 'text',
          text: '全部权重源及本地兜底均请求超时，请检查当前网络连通性',
          font: { size: 'caption1', weight: 'medium' },
          textColor: '#FF3B30',
          maxLines: 2,
        },
      ],
    };
  }

  // 10. 组装展示字段与最后一次更新的精确日期时间
  const info = activeData.info;
  const lastCheckTime = formatExactDateTime(activeData.fetchedAt);

  const flag = codeToFlagEmoji(info.countryCode);
  const zhCountry = info.countryZh || codeToZhCountry(info.countryCode, info.countryCode);
  const locParts = [zhCountry];

  if (info.region && info.region.toLowerCase() !== zhCountry.toLowerCase()) {
    locParts.push(info.region);
  }
  if (
    info.city &&
    info.city.toLowerCase() !== info.region.toLowerCase() &&
    info.city.toLowerCase() !== zhCountry.toLowerCase()
  ) {
    locParts.push(info.city);
  }

  const locationTitle = `${flag} ${locParts.join(' · ')}`;
  const locationSub =
    [info.timezone, info.coords].filter(Boolean).join(' · ') ||
    (info.countryCode ? `地区代码: ${info.countryCode}` : '基础地理定位');

  const ispTitle = info.isp || '未知运营商 / 机房';
  const ipVersion = info.ip.includes(':') ? 'IPv6' : 'IPv4';
  const cleanSource = String(info.source || '').replace(/\(W:\d+\)$/, '');
  const ispSub = [info.asn || '未知 ASN', ipVersion, cleanSource].filter(Boolean).join(' · ');

  const family = ctx.widgetFamily || 'systemMedium';

  // 11. 小尺寸布局 (systemSmall)
  if (family === 'systemSmall') {
    return {
      type: 'widget',
      refreshAfter,
      padding: 13,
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
              src: 'sf-symbol:circle.fill',
              width: 8,
              height: 8,
              color: '#34C759',
            },
            {
              type: 'text',
              text: locationTitle,
              font: { size: 'caption1', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
              maxLines: 1,
              minScale: 0.75,
            },
          ],
        },
        { type: 'spacer' },
        {
          type: 'text',
          text: info.ip,
          font: { size: 'footnote', weight: 'bold', family: 'Menlo' },
          textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
          maxLines: 2,
          minScale: 0.65,
        },
        { type: 'spacer' },
        {
          type: 'text',
          text: ispTitle,
          font: { size: 'caption2', weight: 'semibold' },
          textColor: '#0A84FF',
          maxLines: 1,
          minScale: 0.7,
        },
        {
          type: 'text',
          text: lastCheckTime.compact,
          font: { size: 'caption2', weight: 'medium', family: 'Menlo' },
          textColor: '#8E8E93',
          maxLines: 1,
          minScale: 0.75,
        },
      ],
    };
  }

  // 12. 中尺寸及大尺寸默认布局 (systemMedium / systemLarge)
  return {
    type: 'widget',
    refreshAfter,
    padding: 14,
    gap: 8,
    backgroundColor: { light: '#F5F7FA', dark: '#141619' },
    children: [
      // 顶部状态栏：左侧出口标识与接入网络，右侧最后更新完整日期时间
      {
        type: 'stack',
        direction: 'row',
        alignItems: 'center',
        gap: 5,
        children: [
          {
            type: 'image',
            src: 'sf-symbol:circle.fill',
            width: 8,
            height: 8,
            color: '#34C759',
          },
          {
            type: 'text',
            text: '出口 IP 详情',
            font: { size: 'subheadline', weight: 'bold' },
            textColor: '#8E8E93',
            maxLines: 1,
          },
          {
            type: 'text',
            text: netTag,
            font: { size: 'caption2', weight: 'semibold' },
            textColor: '#0A84FF',
            maxLines: 1,
            minScale: 0.7,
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
      // 中部主 IP 行
      {
        type: 'text',
        text: info.ip,
        font: { size: 'title3', weight: 'bold', family: 'Menlo' },
        textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
        maxLines: 1,
        minScale: 0.55,
      },
      // 底部双卡片网格
      {
        type: 'stack',
        direction: 'row',
        gap: 8,
        flex: 1,
        children: [
          // 左卡片：市级地理定位
          {
            type: 'stack',
            direction: 'column',
            alignItems: 'start',
            flex: 1,
            padding: [8, 10],
            gap: 4,
            borderRadius: 10,
            backgroundColor: { light: '#FFFFFF', dark: '#1F2227' },
            children: [
              {
                type: 'stack',
                direction: 'row',
                alignItems: 'center',
                gap: 4,
                children: [
                  {
                    type: 'image',
                    src: 'sf-symbol:mappin.and.ellipse',
                    width: 11,
                    height: 11,
                    color: '#34C759',
                  },
                  {
                    type: 'text',
                    text: '地理位置',
                    font: { size: 'caption2', weight: 'bold' },
                    textColor: '#8E8E93',
                  },
                ],
              },
              {
                type: 'text',
                text: locationTitle,
                font: { size: 'footnote', weight: 'bold' },
                textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
                maxLines: 2,
                minScale: 0.75,
              },
              { type: 'spacer' },
              {
                type: 'text',
                text: locationSub,
                font: { size: 'caption2', weight: 'medium', family: 'Menlo' },
                textColor: '#8E8E93',
                maxLines: 1,
                minScale: 0.7,
              },
            ],
          },
          // 右卡片：运营商与 ASN（右下角仅显示纯数据源名称）
          {
            type: 'stack',
            direction: 'column',
            alignItems: 'start',
            flex: 1,
            padding: [8, 10],
            gap: 4,
            borderRadius: 10,
            backgroundColor: { light: '#FFFFFF', dark: '#1F2227' },
            children: [
              {
                type: 'stack',
                direction: 'row',
                alignItems: 'center',
                gap: 4,
                children: [
                  {
                    type: 'image',
                    src: 'sf-symbol:server.rack',
                    width: 11,
                    height: 11,
                    color: '#0A84FF',
                  },
                  {
                    type: 'text',
                    text: '运营商 / ASN',
                    font: { size: 'caption2', weight: 'bold' },
                    textColor: '#8E8E93',
                  },
                ],
              },
              {
                type: 'text',
                text: ispTitle,
                font: { size: 'footnote', weight: 'bold' },
                textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
                maxLines: 2,
                minScale: 0.75,
              },
              { type: 'spacer' },
              {
                type: 'text',
                text: ispSub,
                font: { size: 'caption2', weight: 'medium', family: 'Menlo' },
                textColor: '#0A84FF',
                maxLines: 1,
                minScale: 0.65,
              },
            ],
          },
        ],
      },
    ],
  };
}
