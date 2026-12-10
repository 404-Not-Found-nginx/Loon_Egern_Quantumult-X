export default async function (ctx) {
  // 1. 仅从键值读取密钥，其余参数直接固定（ONE NZ 在前，Ultra 在后）
  const clashSecret = String(ctx.env.CLASH_SECRET || '').trim();
  const clashUrl = 'http://192.168.63.1:9090';
  const targetNames = ['ONE NZ', 'Ultra'];

  // 构造点击小组件后直达 Zashboard 面板的鉴权 URL
  const zashboardUrl = `${clashUrl}/ui/zashboard/#/setup?hostname=192.168.63.1&port=9090&secret=${encodeURIComponent(clashSecret)}`;

  // 设置 5 分钟后自动刷新
  const refreshAfter = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  // 2. 请求 OpenClash /proxies 接口
  const headers = { 'Content-Type': 'application/json' };
  if (clashSecret) {
    headers['Authorization'] = `Bearer ${clashSecret}`;
  }

  let proxiesData = null;
  let errorMsg = '';

  try {
    const resp = await ctx.http.get(`${clashUrl}/proxies`, { headers });
    const json = await resp.json();
    if (json && json.proxies) {
      proxiesData = json.proxies;
    } else {
      errorMsg = json && json.message ? json.message : '认证失败或返回数据异常';
    }
  } catch (err) {
    errorMsg = '无法连接 63.1 路由器';
  }

  // 3. 异常状态视图
  if (!proxiesData) {
    return {
      type: 'widget',
      url: zashboardUrl,
      refreshAfter,
      padding: 14,
      backgroundColor: { light: '#F2F2F7', dark: '#1C1C1E' },
      gap: 6,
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
              text: 'OpenClash 离线',
              font: { size: 'subheadline', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
            },
          ],
        },
        {
          type: 'text',
          text: errorMsg,
          font: { size: 'caption1', weight: 'medium' },
          textColor: '#FF3B30',
          maxLines: 2,
        },
        { type: 'spacer' },
        {
          type: 'text',
          text: clashUrl,
          font: { size: 'caption2', family: 'Menlo' },
          textColor: '#8E8E93',
          maxLines: 1,
          minScale: 0.7,
        },
      ],
    };
  }

  // 4. 解析 ONE NZ 与 Ultra 状态及延迟（兼容策略组与独立节点，同步 Zashboard 400/800/5000 阈值）
  const itemStatuses = targetNames.map((name) => {
    const item = proxiesData[name];
    if (!item) {
      return {
        name,
        subTitle: '对象不存在',
        delay: -1,
        delayText: 'N/A',
        color: '#FF3B30',
      };
    }

    const isGroup = typeof item.now === 'string' && item.now.length > 0;
    const subTitle = isGroup ? item.now : (item.type || '单节点');
    const targetObj = isGroup ? proxiesData[item.now] : item;
    const history =
      targetObj && Array.isArray(targetObj.history) ? targetObj.history : [];
    const latest = history.length > 0 ? history[history.length - 1] : null;
    const delay = latest && typeof latest.delay === 'number' ? latest.delay : -1;

    let delayText = '未测速';
    let color = '#8E8E93';

    if (delay === 0 || delay >= 5000) {
      delayText = '超时';
      color = '#FF3B30';
    } else if (delay > 0) {
      delayText = `${delay} ms`;
      if (delay < 400) {
        color = '#34C759';
      } else if (delay < 800) {
        color = '#FF9500';
      } else {
        color = '#FF3B30';
      }
    }

    return {
      name,
      subTitle,
      delay,
      delayText,
      color,
    };
  });

  const family = ctx.widgetFamily || 'systemMedium';

  // 5. 锁屏内联尺寸 (accessoryInline)
  if (family === 'accessoryInline') {
    const summary = itemStatuses
      .map((g) => `${g.name}:${g.delayText}`)
      .join(' | ');
    return {
      type: 'widget',
      url: zashboardUrl,
      refreshAfter,
      children: [
        {
          type: 'text',
          text: summary,
          maxLines: 1,
          minScale: 0.7,
        },
      ],
    };
  }

  // 6. 锁屏矩形尺寸 (accessoryRectangular)
  if (family === 'accessoryRectangular') {
    return {
      type: 'widget',
      url: zashboardUrl,
      refreshAfter,
      gap: 3,
      children: [
        {
          type: 'text',
          text: 'OpenClash · 63.1',
          font: { size: 'caption2', weight: 'bold' },
          maxLines: 1,
        },
        ...itemStatuses.map((g) => ({
          type: 'stack',
          direction: 'row',
          alignItems: 'center',
          gap: 4,
          children: [
            {
              type: 'text',
              text: `${g.name}:`,
              font: { size: 'caption1', weight: 'semibold' },
              maxLines: 1,
            },
            {
              type: 'text',
              text: g.subTitle,
              font: { size: 'caption1' },
              flex: 1,
              maxLines: 1,
              minScale: 0.75,
            },
            {
              type: 'text',
              text: g.delayText,
              font: { size: 'caption2', weight: 'medium' },
              maxLines: 1,
            },
          ],
        })),
      ],
    };
  }

  // 7. 主屏幕小尺寸 (systemSmall)
  if (family === 'systemSmall') {
    return {
      type: 'widget',
      url: zashboardUrl,
      refreshAfter,
      padding: 12,
      gap: 8,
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
              src: 'sf-symbol:network',
              width: 13,
              height: 13,
              color: '#0A84FF',
            },
            {
              type: 'text',
              text: 'OpenClash',
              font: { size: 'caption1', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
              maxLines: 1,
            },
            { type: 'spacer' },
            {
              type: 'date',
              date: nowIso,
              format: 'time',
              font: { size: 'caption2', weight: 'medium' },
              textColor: '#8E8E93',
            },
          ],
        },
        ...itemStatuses.map((g) => ({
          type: 'stack',
          direction: 'column',
          alignItems: 'start',
          padding: [6, 8],
          gap: 2,
          borderRadius: 8,
          backgroundColor: { light: '#FFFFFF', dark: '#1F2227' },
          children: [
            {
              type: 'stack',
              direction: 'row',
              alignItems: 'center',
              children: [
                {
                  type: 'text',
                  text: g.name,
                  font: { size: 'caption2', weight: 'bold' },
                  textColor: '#8E8E93',
                  maxLines: 1,
                },
                { type: 'spacer' },
                {
                  type: 'text',
                  text: g.delayText,
                  font: { size: 'caption2', weight: 'semibold', family: 'Menlo' },
                  textColor: g.color,
                  maxLines: 1,
                },
              ],
            },
            {
              type: 'text',
              text: g.subTitle,
              font: { size: 'footnote', weight: 'semibold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
              maxLines: 1,
              minScale: 0.75,
            },
          ],
        })),
      ],
    };
  }

  // 8. 主屏幕中尺寸及大尺寸默认布局 (systemMedium / systemLarge)
  return {
    type: 'widget',
    url: zashboardUrl,
    refreshAfter,
    padding: 14,
    gap: 10,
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
            src: 'sf-symbol:network',
            width: 15,
            height: 15,
            color: '#0A84FF',
          },
          {
            type: 'text',
            text: 'OpenClash 监控',
            font: { size: 'subheadline', weight: 'bold' },
            textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
          },
          {
            type: 'text',
            text: '63.1',
            font: { size: 'caption2', weight: 'semibold', family: 'Menlo' },
            textColor: '#0A84FF',
          },
          { type: 'spacer' },
          {
            type: 'date',
            date: nowIso,
            format: 'time',
            font: { size: 'caption1', weight: 'medium' },
            textColor: '#8E8E93',
          },
        ],
      },
      {
        type: 'stack',
        direction: 'row',
        gap: 10,
        flex: 1,
        children: itemStatuses.map((g) => ({
          type: 'stack',
          url: zashboardUrl,
          direction: 'column',
          alignItems: 'start',
          flex: 1,
          padding: 10,
          gap: 6,
          borderRadius: 12,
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
                  width: 8,
                  height: 8,
                  color: g.color,
                },
                {
                  type: 'text',
                  text: g.name,
                  font: { size: 'caption1', weight: 'bold' },
                  textColor: '#8E8E93',
                  maxLines: 1,
                },
              ],
            },
            {
              type: 'text',
              text: g.subTitle,
              font: { size: 'callout', weight: 'bold' },
              textColor: { light: '#1C1C1E', dark: '#FFFFFF' },
              maxLines: 2,
              minScale: 0.75,
            },
            { type: 'spacer' },
            {
              type: 'text',
              text: g.delayText,
              font: { size: 'caption1', weight: 'semibold', family: 'Menlo' },
              textColor: g.color,
              maxLines: 1,
            },
          ],
        })),
      },
    ],
  };
}
