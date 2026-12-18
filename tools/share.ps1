$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

function Say($t, $c = 'White') { Write-Host $t -ForegroundColor $c }

# 1) 서버가 켜져 있는지 확인
try {
  Invoke-WebRequest -UseBasicParsing 'http://localhost:8787/api/health' -TimeoutSec 3 | Out-Null
} catch {
  Say ''
  Say '  [안내] 서버가 꺼져 있습니다. start.bat 을 먼저 더블클릭해서 켜 둔 다음, 이 파일을 다시 실행해 주세요.' 'Yellow'
  exit 1
}

# 2) 외부 연결 프로그램(cloudflared) 준비 - 처음 한 번만 내려받음
$exe = Join-Path $PSScriptRoot 'cloudflared.exe'
if (-not (Test-Path $exe)) {
  Say ''
  Say '  [1/2] 외부 연결 프로그램을 내려받고 있습니다 (처음 한 번만, 약 30MB)...' 'Cyan'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $arch = if ([Environment]::Is64BitOperatingSystem) { 'amd64' } else { '386' }
  $src = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-$arch.exe"
  try {
    Invoke-WebRequest -UseBasicParsing -Uri $src -OutFile $exe
  } catch {
    if (Test-Path $exe) { Remove-Item $exe -Force }
    Say '  [오류] 내려받기에 실패했습니다. 인터넷 연결을 확인하고 다시 실행해 주세요.' 'Red'
    exit 1
  }
}

# 3) 인터넷 주소 만들기
Say ''
Say '  [2/2] 카톡으로 보낼 인터넷 주소를 만들고 있습니다... (10~30초)' 'Cyan'
$log = Join-Path $env:TEMP 'ezm-share.log'
if (Test-Path $log) { Remove-Item $log -Force }
$proc = Start-Process -FilePath $exe -ArgumentList @('tunnel', '--no-autoupdate', '--url', 'http://localhost:8787') `
  -NoNewWindow -PassThru -RedirectStandardError $log

$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) {
  Start-Sleep -Milliseconds 500
  if ($proc.HasExited) { break }
  if (Test-Path $log) {
    $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($m) { $url = $m.Matches[0].Value }
  }
}

if (-not $url) {
  Say '  [오류] 주소를 만들지 못했습니다. 잠시 후 다시 실행해 주세요.' 'Red'
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
  exit 1
}

try { Set-Clipboard -Value $url } catch { }

Say ''
Say '  ============================================================' 'Green'
Say '   카톡으로 보낼 주소 (이미 복사되어 있습니다. 카톡에 Ctrl+V)' 'Green'
Say ''
Say "     $url" 'Yellow'
Say ''
Say "   관리자 화면 : $url/admin" 'Gray'
Say '  ============================================================' 'Green'
Say ''
Say '  * 이 창과 start.bat 창을 둘 다 켜 두어야 거래처가 접속할 수 있습니다.' 'White'
Say '  * 이 창을 닫으면 주소가 끊기고, 다시 실행하면 주소가 새로 바뀝니다.' 'White'
Say '  * 컴퓨터가 절전 모드로 들어가지 않게 해 주세요.' 'White'
Say ''
Start-Process $url

try { Wait-Process -Id $proc.Id } finally {
  if (-not $proc.HasExited) { Stop-Process -Id $proc.Id -Force }
}
