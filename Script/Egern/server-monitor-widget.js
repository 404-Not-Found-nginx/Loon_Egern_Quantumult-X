// Unified Server Monitor Widget for Egern (Linux + Windows Auto-Detect / Selectable)
// Env: host, port (default 22), username, password (or privateKey), OS_TYPE (auto/linux/windows), NAME (optional)

export default async function (ctx) {
  const fmtBytes = b => {
    if (b >= 1e12) return (b / 1e12).toFixed(1) + 'T';
    if (b >= 1e9)  return (b / 1e9).toFixed(1) + 'G';
    if (b >= 1e6)  return (b / 1e6).toFixed(1) + 'M';
    if (b >= 1e3)  return (b / 1e3).toFixed(0) + 'K';
    return Math.round(b) + 'B';
  };

  let d;
  let session;
  try {
    const env = ctx.env || {};
    const { host, username, password, privateKey, port } = env;
    const osMode = String(env.OS_TYPE || 'auto').trim().toLowerCase();
    const customName = String(env.NAME || '').trim();
    if (!host || !username) {
      throw new Error('缺少环境变量: 请在模块参数中填写 host、username 与 password/privateKey');
    }

    const sk = k => `srv_${String(host).replace(/[^a-zA-Z0-9._-]/g, '_')}_${port || 22}_${k}`;
    session = await ctx.ssh.connect({
      host,
      port: Number(port || 22),
      username,
      ...(privateKey ? { privateKey } : { password }),
      timeout: 10000,
    });

    let targetOS = (osMode === 'linux' || osMode === 'windows') ? osMode : 'auto';
    if (targetOS === 'auto') {
      try {
        const probe = await session.exec('uname -s 2>/dev/null');
        targetOS = /linux/i.test(String(probe.stdout || '')) ? 'linux' : 'windows';
      } catch (_) {
        targetOS = 'windows';
      }
    }

    const SEP = '<<SEP>>';
    const now = Date.now();

    if (targetOS === 'linux') {
      const cmds = [
        'hostname -s 2>/dev/null || hostname',
        'cat /proc/loadavg',
        'uptime -p 2>/dev/null || uptime',
        'head -1 /proc/stat',
        'free -b',
        'df -B1 / | tail -1',
        'nproc',
        'uname -r',
        "awk '/^ *(eth|en|wlan|ens|eno|bond|veth)/{rx+=$2;tx+=$10}END{print rx,tx}' /proc/net/dev",
        'cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null || cat /sys/class/hwmon/hwmon0/temp1_input 2>/dev/null || echo 0',
        "awk '$3~/^(sd[a-z]|vd[a-z]|nvme[0-9]+n[0-9]+|mmcblk[0-9]+)$/{r+=$6;w+=$10}END{print r*512,w*512}' /proc/diskstats 2>/dev/null || echo '0 0'",
        "ls /proc 2>/dev/null | grep -c '^[0-9]' || echo 0",
      ];
      const { stdout } = await session.exec(cmds.join(` && echo '${SEP}' && `));
      const p = String(stdout || '').split(SEP).map(s => s.trim());
      if (p.length < 8) throw new Error('Linux 采集返回数据不完整');

      const hostname = customName || p[0] || 'linux-server';
      const la = (p[1] || '0 0 0').split(/\s+/);
      const load = [la[0] || '0', la[1] || '0', la[2] || '0'];
      const uptime = (p[2] || '').replace(/^up\s+/, '').replace(/,\s*$/, '');

      const cpuNums = (p[3] || '').replace(/^cpu\s+/, '').split(/\s+/).map(Number);
      const cpuTotal = cpuNums.reduce((a, b) => a + b, 0);
      const cpuIdle = cpuNums[3] || 0;
      const prevCpu = ctx.storage.getJSON(sk('cpu'));
      let cpuPct = 0;
      if (prevCpu && cpuTotal > prevCpu.t) {
        cpuPct = Math.round(((cpuTotal - prevCpu.t - (cpuIdle - prevCpu.i)) / (cpuTotal - prevCpu.t)) * 100);
      }
      ctx.storage.setJSON(sk('cpu'), { t: cpuTotal, i: cpuIdle });
      cpuPct = Math.max(0, Math.min(100, cpuPct));
      const cpuHist = ctx.storage.getJSON(sk('cpuH')) || [];
      cpuHist.push(cpuPct);
      while (cpuHist.length > 20) cpuHist.shift();
      ctx.storage.setJSON(sk('cpuH'), cpuHist);

      const memLine = (p[4] || '').split('\n').find(l => /^Mem:/.test(l)) || '';
      const swapLine = (p[4] || '').split('\n').find(l => /^Swap:/.test(l)) || '';
      const mm = memLine.split(/\s+/), sm = swapLine.split(/\s+/);
      const memTotal = Number(mm[1]) || 1, memUsed = Number(mm[2]) || 0;
      const memPct = Math.round((memUsed / memTotal) * 100);
      const swapTotal = Number(sm[1]) || 0, swapUsed = Number(sm[2]) || 0;
      const swapPct = swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 100) : 0;
      const memHist = ctx.storage.getJSON(sk('memH')) || [];
      memHist.push(memPct);
      while (memHist.length > 20) memHist.shift();
      ctx.storage.setJSON(sk('memH'), memHist);

      const df = (p[5] || '').split(/\s+/);
      const diskTotal = Number(df[1]) || 1, diskUsed = Number(df[2]) || 0;
      const diskPct = parseInt(df[4]) || 0;
      const cores = parseInt(p[6]) || 1;
      const kernel = (p[7] || '').split('-')[0];

      const nn = (p[8] || '0 0').split(/\s+/);
      const netRx = Number(nn[0]) || 0, netTx = Number(nn[1]) || 0;
      const prevNet = ctx.storage.getJSON(sk('net'));
      let rxRate = 0, txRate = 0;
      if (prevNet && prevNet.ts) {
        const el = (now - prevNet.ts) / 1000;
        if (el > 0 && el < 3600) {
          rxRate = Math.max(0, (netRx - prevNet.rx) / el);
          txRate = Math.max(0, (netTx - prevNet.tx) / el);
        }
      }
      ctx.storage.setJSON(sk('net'), { rx: netRx, tx: netTx, ts: now });

      const tempRaw = parseInt(p[9]) || 0;
      const temp = tempRaw > 1000 ? Math.round(tempRaw / 1000) : tempRaw;

      const dio = (p[10] || '0 0').split(/\s+/);
      const drt = Number(dio[0]) || 0, dwt = Number(dio[1]) || 0;
      const prevDsk = ctx.storage.getJSON(sk('dsk'));
      let diskRd = 0, diskWr = 0;
      if (prevDsk && prevDsk.ts) {
        const el = (now - prevDsk.ts) / 1000;
        if (el > 0 && el < 3600) {
          diskRd = Math.max(0, (drt - prevDsk.r) / el);
          diskWr = Math.max(0, (dwt - prevDsk.w) / el);
        }
      }
      ctx.storage.setJSON(sk('dsk'), { r: drt, w: dwt, ts: now });

      const procs = parseInt(p[11]) || 0;
      d = {
        hostname, load, uptime, cpuPct, cpuHist, cores, kernel,
        memTotal, memUsed, memPct, memHist, swapTotal, swapUsed, swapPct,
        diskTotal, diskUsed, diskPct, diskRd, diskWr,
        rxRate, txRate, netRx, netTx, temp, procs,
      };
    } else {
      const psBlock = [
        '& {',
        "$ErrorActionPreference = 'SilentlyContinue';",
        '$os = Get-CimInstance Win32_OperatingSystem; if (-not $os) { $os = Get-WmiObject Win32_OperatingSystem };',
        '$cs = Get-CimInstance Win32_ComputerSystem; if (-not $cs) { $cs = Get-WmiObject Win32_ComputerSystem };',
        '$pObj = Get-CimInstance Win32_Processor; if (-not $pObj) { $pObj = Get-WmiObject Win32_Processor };',
        '$cpu = ($pObj | Measure-Object -Property LoadPercentage -Average).Average; if ($null -eq $cpu) { $cpu = 0 };',
        '$boot = $os.LastBootUpTime; if ($boot -is [string]) { $boot = [Management.ManagementDateTimeConverter]::ToDateTime($boot) };',
        "$upStr = if ($boot) { $up = (Get-Date) - $boot; '{0}d {1}h {2}m' -f [int]$up.TotalDays, $up.Hours, $up.Minutes } else { '' };",
        '$sysP = Get-CimInstance Win32_PerfFormattedData_PerfOS_System; $q = if ($sysP) { $sysP.ProcessorQueueLength } else { 0 }; if ($null -eq $q) { $q = 0 };',
        '$disks = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3"; if (-not $disks) { $disks = Get-WmiObject Win32_LogicalDisk -Filter "DriveType=3" };',
        '$dTot = ($disks | Measure-Object -Property Size -Sum).Sum; $dFree = ($disks | Measure-Object -Property FreeSpace -Sum).Sum;',
        '$pf = Get-CimInstance Win32_PageFileUsage; $swTot = 0; $swUse = 0;',
        'if ($pf) { $swTot = ($pf | Measure-Object -Property AllocatedBaseSize -Sum).Sum * 1048576; $swUse = ($pf | Measure-Object -Property CurrentUsage -Sum).Sum * 1048576 };',
        '$rx = 0; $tx = 0; $nics = Get-NetAdapterStatistics;',
        'if ($nics) { $rx = ($nics | Measure-Object -Property ReceivedBytes -Sum).Sum; $tx = ($nics | Measure-Object -Property SentBytes -Sum).Sum } else { $pnet = Get-CimInstance Win32_PerfRawData_Tcpip_NetworkInterface; if ($pnet) { $rx = ($pnet | Measure-Object -Property BytesReceivedPersec -Sum).Sum; $tx = ($pnet | Measure-Object -Property BytesSentPersec -Sum).Sum } };',
        '$pd = Get-CimInstance Win32_PerfRawData_PerfDisk_PhysicalDisk -Filter "Name=\'_Total\'";',
        '$dr = if ($pd) { [double]$pd.DiskReadBytesPersec } else { 0 }; $dw = if ($pd) { [double]$pd.DiskWriteBytesPersec } else { 0 };',
        '$procs = (Get-Process).Count;',
        '$out = @($env:COMPUTERNAME, "$q 0 0", $upStr, [math]::Round([double]$cpu), ([double]$os.TotalVisibleMemorySize * 1024), (([double]$os.TotalVisibleMemorySize - [double]$os.FreePhysicalMemory) * 1024), [double]$swTot, [double]$swUse, [double]$dTot, ([double]$dTot - [double]$dFree), [int]$cs.NumberOfLogicalProcessors, $os.Version, "$rx $tx", 0, "$dr $dw", $procs);',
        `Write-Output ($out -join '${SEP}')`,
        '}',
      ].join(' ') + '\n';

      let res = await session.exec(
        'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command -',
        { stdin: psBlock }
      );
      if (!String(res.stdout || '').includes(SEP)) {
        res = await session.exec(
          '%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command -',
          { stdin: psBlock }
        );
      }
      const stdout = String(res.stdout || '');
      const stderr = String(res.stderr || '').trim();
      if (!stdout.includes(SEP)) {
        throw new Error(`PowerShell 未返回有效数据 (code=${res.code}): ${stderr || 'stdout 为空'}`);
      }

      const p = stdout.split(SEP).map(s => s.trim());
      const hostname = customName || p[0] || 'win-server';
      const la = (p[1] || '0 0 0').split(/\s+/);
      const load = [la[0] || '0', la[1] || '0', la[2] || '0'];
      const uptime = p[2] || '';

      const cpuPct = Math.max(0, Math.min(100, parseInt(p[3]) || 0));
      const cpuHist = ctx.storage.getJSON(sk('cpuH')) || [];
      cpuHist.push(cpuPct);
      while (cpuHist.length > 20) cpuHist.shift();
      ctx.storage.setJSON(sk('cpuH'), cpuHist);

      const memTotal = Number(p[4]) || 1;
      const memUsed = Math.max(0, Number(p[5]) || 0);
      const memPct = Math.round((memUsed / memTotal) * 100);
      const swapTotal = Number(p[6]) || 0;
      const swapUsed = Math.max(0, Number(p[7]) || 0);
      const swapPct = swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 100) : 0;
      const memHist = ctx.storage.getJSON(sk('memH')) || [];
      memHist.push(memPct);
      while (memHist.length > 20) memHist.shift();
      ctx.storage.setJSON(sk('memH'), memHist);

      const diskTotal = Number(p[8]) || 1;
      const diskUsed = Math.max(0, Number(p[9]) || 0);
      const diskPct = Math.round((diskUsed / diskTotal) * 100);
      const cores = parseInt(p[10]) || 1;
      const kernel = p[11] || '';

      const nn = (p[12] || '0 0').split(/\s+/);
      const netRx = Number(nn[0]) || 0, netTx = Number(nn[1]) || 0;
      const prevNet = ctx.storage.getJSON(sk('net'));
      let rxRate = 0, txRate = 0;
      if (prevNet && prevNet.ts) {
        const el = (now - prevNet.ts) / 1000;
        if (el > 0 && el < 3600) {
          rxRate = Math.max(0, (netRx - prevNet.rx) / el);
          txRate = Math.max(0, (netTx - prevNet.tx) / el);
        }
      }
      ctx.storage.setJSON(sk('net'), { rx: netRx, tx: netTx, ts: now });

      const temp = parseInt(p[13]) || 0;
      const dio = (p[14] || '0 0').split(/\s+/);
      const drt = Number(dio[0]) || 0, dwt = Number(dio[1]) || 0;
      const prevDsk = ctx.storage.getJSON(sk('dsk'));
      let diskRd = 0, diskWr = 0;
      if (prevDsk && prevDsk.ts) {
        const el = (now - prevDsk.ts) / 1000;
        if (el > 0 && el < 3600) {
          diskRd = Math.max(0, (drt - prevDsk.r) / el);
          diskWr = Math.max(0, (dwt - prevDsk.w) / el);
        }
      }
      ctx.storage.setJSON(sk('dsk'), { r: drt, w: dwt, ts: now });

      const procs = parseInt(p[15]) || 0;
      d = {
        hostname, load, uptime, cpuPct, cpuHist, cores, kernel,
        memTotal, memUsed, memPct, memHist, swapTotal, swapUsed, swapPct,
        diskTotal, diskUsed, diskPct, diskRd, diskWr,
        rxRate, txRate, netRx, netTx, temp, procs,
      };
    }
  } catch (e) {
    d = { error: String(e.message || e) };
  } finally {
    if (session && typeof session.close === 'function') {
      try { await session.close(); } catch (_) {}
    }
  }

  const C = {
    bg1: '#0d1117', bg2: '#161b22', barBg: '#30363d',
    text: '#e6edf3', muted: '#7d8590', dim: '#484f58',
    cpu: '#3fb950', mem: '#58a6ff', swap: '#a371f7',
    net: '#f778ba', disk: '#d29922', temp: '#ff7b72',
  };

  const pctColor = (pct, lo, hi) => pct >= hi ? C.temp : pct >= lo ? C.disk : C.cpu;
  const alphaHex = a => Math.round(a * 255).toString(16).padStart(2, '0');
  const bgGradient = {
    type: 'linear', colors: [C.bg1, C.bg2],
    startPoint: { x: 0, y: 0 }, endPoint: { x: 0.3, y: 1 },
  };

  const bar = (pct, color, h = 6) => ({
    type: 'stack', direction: 'row', height: h, borderRadius: h / 2,
    backgroundColor: C.barBg,
    children: pct > 0
      ? [
          { type: 'stack', flex: Math.max(1, pct), height: h, borderRadius: h / 2, backgroundColor: color, children: [] },
          ...(pct < 100 ? [{ type: 'spacer', flex: 100 - pct }] : []),
        ]
      : [{ type: 'spacer' }],
  });

  const spark = (data, color, h = 20) => {
    if (!data || data.length === 0) return { type: 'spacer', length: h };
    const mx = Math.max(...data, 1);
    return {
      type: 'stack', direction: 'row', alignItems: 'end', height: h, gap: 1,
      children: data.map(v => {
        const r = v / mx;
        return {
          type: 'stack', flex: 1, borderRadius: 1, children: [],
          backgroundColor: color + alphaHex(0.3 + 0.7 * r),
          height: Math.max(1, Math.round(r * h)),
        };
      }),
    };
  };

  const metric = (icon, label, pct, val, color) => ({
    type: 'stack', direction: 'column', gap: 3,
    children: [
      { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
        { type: 'image', src: `sf-symbol:${icon}`, color, width: 11, height: 11 },
        { type: 'text', text: label, font: { size: 'caption1', weight: 'semibold' }, textColor: C.text },
        { type: 'spacer' },
        { type: 'text', text: val, font: { size: 11, weight: 'medium', family: 'Menlo' }, textColor: color },
      ]},
      bar(pct, color),
    ],
  });

  const divider = {
    type: 'stack', height: 0.5, backgroundColor: C.barBg, children: [{ type: 'spacer' }],
  };

  const header = (iconSize) => ({
    type: 'stack', direction: 'row', alignItems: 'center', gap: 6, children: [
      { type: 'image', src: 'sf-symbol:desktopcomputer', color: C.mem, width: iconSize, height: iconSize },
      { type: 'text', text: d.hostname, font: { size: 'headline', weight: 'bold' }, textColor: C.text, maxLines: 1 },
      { type: 'spacer' },
      { type: 'text', text: d.uptime, font: { size: 'caption2' }, textColor: C.muted, maxLines: 1, minScale: 0.7 },
    ],
  });

  const footer = {
    type: 'stack', direction: 'row', alignItems: 'center', children: [
      { type: 'date', date: new Date().toISOString(), format: 'relative', font: { size: 'caption2' }, textColor: C.dim },
      { type: 'spacer' },
      { type: 'text', text: `${d.procs} processes`, font: { size: 'caption2' }, textColor: C.dim },
    ],
  };

  if (d.error) {
    return {
      type: 'widget', padding: 16, gap: 8, backgroundColor: C.bg1,
      children: [
        { type: 'stack', direction: 'row', alignItems: 'center', gap: 8, children: [
          { type: 'image', src: 'sf-symbol:exclamationmark.triangle.fill', color: C.temp, width: 20, height: 20 },
          { type: 'text', text: 'Execution Error', font: { size: 'headline', weight: 'bold' }, textColor: C.text },
        ]},
        { type: 'text', text: d.error, font: { size: 'caption1' }, textColor: C.muted, maxLines: 4 },
      ],
    };
  }

  if (ctx.widgetFamily === 'accessoryInline') {
    return {
      type: 'widget',
      children: [{ type: 'text', text: `${d.hostname}  CPU ${d.cpuPct}%  MEM ${d.memPct}%` }],
    };
  }

  if (ctx.widgetFamily === 'accessoryCircular') {
    return {
      type: 'widget', padding: 4,
      children: [
        { type: 'spacer' },
        { type: 'text', text: `${d.cpuPct}%`, font: { size: 'title2', weight: 'bold' }, textAlign: 'center' },
        { type: 'text', text: 'CPU', font: { size: 'caption2', weight: 'medium' }, textAlign: 'center', opacity: 0.7 },
        { type: 'spacer' },
      ],
    };
  }

  if (ctx.widgetFamily === 'accessoryRectangular') {
    return {
      type: 'widget', gap: 2,
      children: [
        { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
          { type: 'image', src: 'sf-symbol:desktopcomputer', width: 11, height: 11 },
          { type: 'text', text: d.hostname, font: { size: 'headline', weight: 'bold' }, maxLines: 1 },
        ]},
        { type: 'text', text: `CPU ${d.cpuPct}%  MEM ${d.memPct}%  DSK ${d.diskPct}%`, font: { size: 11, family: 'Menlo' } },
        { type: 'text', text: `↓${fmtBytes(d.rxRate)}/s  ↑${fmtBytes(d.txRate)}/s`, font: { size: 11, family: 'Menlo' }, opacity: 0.7 },
      ],
    };
  }

  if (ctx.widgetFamily === 'systemSmall') {
    return {
      type: 'widget', backgroundGradient: bgGradient, padding: 12, gap: 6,
      children: [
        { type: 'stack', direction: 'row', alignItems: 'center', gap: 6, children: [
          { type: 'image', src: 'sf-symbol:desktopcomputer', color: C.mem, width: 13, height: 13 },
          { type: 'text', text: d.hostname, font: { size: 'subheadline', weight: 'bold' }, textColor: C.text, maxLines: 1, minScale: 0.8 },
          { type: 'spacer' },
        ]},
        spark(d.cpuHist, C.cpu, 20),
        metric('cpu', 'CPU', d.cpuPct, `${d.cpuPct}%`, pctColor(d.cpuPct, 60, 85)),
        metric('memorychip', 'MEM', d.memPct, `${d.memPct}%`, pctColor(d.memPct, 60, 85)),
        metric('internaldrive', 'DSK', d.diskPct, `${d.diskPct}%`, pctColor(d.diskPct, 70, 90)),
      ],
    };
  }

  if (ctx.widgetFamily === 'systemMedium') {
    return {
      type: 'widget', backgroundGradient: bgGradient, padding: [10, 14],
      children: [
        header(14),
        { type: 'spacer' },
        { type: 'stack', direction: 'column', gap: 6, children: [
          { type: 'stack', direction: 'column', gap: 2, children: [
            { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
              { type: 'image', src: 'sf-symbol:cpu', color: C.cpu, width: 11, height: 11 },
              { type: 'text', text: `CPU ${d.cores}C`, font: { size: 'caption1', weight: 'semibold' }, textColor: C.text },
              { type: 'text', text: `${d.cpuPct}%`, font: { size: 'caption1', weight: 'bold', family: 'Menlo' }, textColor: pctColor(d.cpuPct, 60, 85) },
              { type: 'spacer' },
              { type: 'text', text: `Queue ${d.load[0]}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
            ]},
            bar(d.cpuPct, pctColor(d.cpuPct, 60, 85), 4),
          ]},
          { type: 'stack', direction: 'column', gap: 2, children: [
            { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
              { type: 'image', src: 'sf-symbol:memorychip', color: C.mem, width: 11, height: 11 },
              { type: 'text', text: 'MEM', font: { size: 'caption1', weight: 'semibold' }, textColor: C.text },
              { type: 'text', text: `${d.memPct}%`, font: { size: 'caption1', weight: 'bold', family: 'Menlo' }, textColor: pctColor(d.memPct, 60, 85) },
              { type: 'spacer' },
              { type: 'text', text: `${fmtBytes(d.memUsed)} / ${fmtBytes(d.memTotal)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
            ]},
            bar(d.memPct, pctColor(d.memPct, 60, 85), 4),
          ]},
          { type: 'stack', direction: 'column', gap: 2, children: [
            { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
              { type: 'image', src: 'sf-symbol:internaldrive', color: C.disk, width: 11, height: 11 },
              { type: 'text', text: 'DSK', font: { size: 'caption1', weight: 'semibold' }, textColor: C.text },
              { type: 'text', text: `${d.diskPct}%`, font: { size: 'caption1', weight: 'bold', family: 'Menlo' }, textColor: pctColor(d.diskPct, 70, 90) },
              { type: 'spacer' },
              { type: 'text', text: `${fmtBytes(d.diskUsed)} / ${fmtBytes(d.diskTotal)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
            ]},
            bar(d.diskPct, pctColor(d.diskPct, 70, 90), 4),
          ]},
          { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
            { type: 'image', src: 'sf-symbol:network', color: C.net, width: 11, height: 11 },
            { type: 'text', text: 'NET', font: { size: 'caption1', weight: 'semibold' }, textColor: C.text },
            { type: 'text', text: `↓${fmtBytes(d.rxRate)}/s`, font: { size: 11, family: 'Menlo', weight: 'medium' }, textColor: C.net },
            { type: 'text', text: `↑${fmtBytes(d.txRate)}/s`, font: { size: 11, family: 'Menlo', weight: 'medium' }, textColor: C.swap },
            { type: 'spacer' },
            { type: 'text', text: `↓${fmtBytes(d.netRx)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
            { type: 'text', text: `↑${fmtBytes(d.netTx)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
          ]},
        ]},
        { type: 'spacer' },
        footer,
      ],
    };
  }

  return {
    type: 'widget', backgroundGradient: bgGradient, padding: [12, 14], gap: 6,
    children: [
      header(16),
      divider,
      { type: 'spacer' },
      { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
        { type: 'image', src: 'sf-symbol:cpu', color: C.cpu, width: 13, height: 13 },
        { type: 'text', text: `CPU ${d.cores}C`, font: { size: 'caption1', weight: 'bold' }, textColor: C.text },
        { type: 'text', text: `${d.cpuPct}%`, font: { size: 'caption1', weight: 'bold', family: 'Menlo' }, textColor: pctColor(d.cpuPct, 60, 85) },
        { type: 'spacer' },
        { type: 'text', text: `Queue ${d.load[0]}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
      ]},
      spark(d.cpuHist, pctColor(d.cpuPct, 60, 85), 28),
      bar(d.cpuPct, pctColor(d.cpuPct, 60, 85), 6),
      divider,
      { type: 'spacer' },
      { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
        { type: 'image', src: 'sf-symbol:memorychip', color: C.mem, width: 13, height: 13 },
        { type: 'text', text: 'MEM', font: { size: 'caption1', weight: 'bold' }, textColor: C.text },
        { type: 'text', text: `${d.memPct}%`, font: { size: 'caption1', weight: 'bold', family: 'Menlo' }, textColor: pctColor(d.memPct, 60, 85) },
        { type: 'spacer' },
        { type: 'text', text: `${fmtBytes(d.memUsed)} / ${fmtBytes(d.memTotal)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
      ]},
      spark(d.memHist, C.mem, 24),
      bar(d.memPct, pctColor(d.memPct, 60, 85), 6),
      ...(d.swapTotal > 0 ? [
        { type: 'stack', direction: 'row', alignItems: 'center', children: [
          { type: 'text', text: `PageFile ${d.swapPct}%`, font: { size: 10, family: 'Menlo' }, textColor: C.swap },
          { type: 'spacer' },
          { type: 'text', text: `${fmtBytes(d.swapUsed)} / ${fmtBytes(d.swapTotal)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
        ]},
        bar(d.swapPct, C.swap, 4),
      ] : []),
      divider,
      { type: 'spacer' },
      { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
        { type: 'image', src: 'sf-symbol:internaldrive', color: C.disk, width: 13, height: 13 },
        { type: 'text', text: 'Disk', font: { size: 'caption1', weight: 'bold' }, textColor: C.text },
        { type: 'text', text: `${d.diskPct}%`, font: { size: 'caption1', weight: 'bold', family: 'Menlo' }, textColor: pctColor(d.diskPct, 70, 90) },
        { type: 'spacer' },
        { type: 'text', text: `${fmtBytes(d.diskUsed)} / ${fmtBytes(d.diskTotal)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
      ]},
      bar(d.diskPct, pctColor(d.diskPct, 70, 90), 6),
      { type: 'stack', direction: 'row', children: [
        { type: 'text', text: `R ${fmtBytes(d.diskRd)}/s`, font: { size: 10, family: 'Menlo' }, textColor: C.disk },
        { type: 'spacer' },
        { type: 'text', text: `W ${fmtBytes(d.diskWr)}/s`, font: { size: 10, family: 'Menlo' }, textColor: C.disk },
      ]},
      divider,
      { type: 'spacer' },
      { type: 'stack', direction: 'row', alignItems: 'center', gap: 4, children: [
        { type: 'image', src: 'sf-symbol:network', color: C.net, width: 13, height: 13 },
        { type: 'text', text: 'Network', font: { size: 'caption1', weight: 'bold' }, textColor: C.text },
        { type: 'spacer' },
        { type: 'text', text: `↓${fmtBytes(d.rxRate)}/s`, font: { size: 11, family: 'Menlo', weight: 'medium' }, textColor: C.net },
        { type: 'text', text: `↑${fmtBytes(d.txRate)}/s`, font: { size: 11, family: 'Menlo', weight: 'medium' }, textColor: C.swap },
      ]},
      { type: 'stack', direction: 'row', children: [
        { type: 'text', text: `Total ↓${fmtBytes(d.netRx)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
        { type: 'spacer' },
        { type: 'text', text: `Total ↑${fmtBytes(d.netTx)}`, font: { size: 10, family: 'Menlo' }, textColor: C.dim },
      ]},
      divider,
      footer,
    ],
  };
}
