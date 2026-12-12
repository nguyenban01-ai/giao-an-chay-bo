param(
    [int]$Port = 8080,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path

$MimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.htm'  = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.ico'  = 'image/x-icon'
    '.txt'  = 'text/plain; charset=utf-8'
    '.md'   = 'text/markdown; charset=utf-8'
}

# Dùng TcpListener thuần (.NET) hỗ trợ cả IPv4 (127.0.0.1) và IPv6 (::1 / localhost)
$Listeners = @()
for ($tryPort = $Port; $tryPort -lt ($Port + 10); $tryPort++) {
    try {
        $v4 = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $tryPort)
        $v4.Start()
        $Listeners += $v4
        try {
            $v6 = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::IPv6Loopback, $tryPort)
            $v6.Start()
            $Listeners += $v6
        } catch {
            # Nếu máy tắt IPv6 vẫn chạy tốt trên IPv4
        }
        $Port = $tryPort
        break
    } catch {
        continue
    }
}

if ($Listeners.Count -eq 0) {
    throw "Khong the mo cong cuc bo tu $Port den $($Port + 9)."
}

$Url = "http://localhost:$Port/"
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  GIAO AN CHAY BO 4 TRU COT - MAY CHU CUC BO DANG CHAY" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  Dia chi truy cap : $Url (hoac http://127.0.0.1:$Port/)" -ForegroundColor Cyan
Write-Host "  Thu muc goc      : $RootDir"
Write-Host "  Bam Ctrl + C trong cua so nay de dung an toan." -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Green

if (-not $NoBrowser) {
    Start-Process $Url
}

function Send-HttpResponse {
    param(
        [System.Net.Sockets.NetworkStream]$Stream,
        [int]$StatusCode,
        [string]$StatusText,
        [string]$ContentType,
        [byte[]]$BodyBytes
    )
    $headerText = "HTTP/1.1 $StatusCode $StatusText`r`n" +
                  "Content-Type: $ContentType`r`n" +
                  "Content-Length: $($BodyBytes.Length)`r`n" +
                  "Cache-Control: no-cache`r`n" +
                  "Connection: close`r`n`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerText)
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($BodyBytes.Length -gt 0) {
        $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
    }
    $Stream.Flush()
}

function Handle-HttpClient {
    param([System.Net.Sockets.TcpClient]$Client)
    try {
        $Client.ReceiveTimeout = 3000
        $Stream = $Client.GetStream()
        $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
        $RequestLine = $Reader.ReadLine()
        if ([string]::IsNullOrWhiteSpace($RequestLine)) {
            return
        }

        while ($true) {
            $h = $Reader.ReadLine()
            if ([string]::IsNullOrEmpty($h)) { break }
        }

        $Parts = $RequestLine.Split(' ')
        $RawUrl = if ($Parts.Length -ge 2) { $Parts[1] } else { '/' }
        $PathOnly = ($RawUrl -split '\?')[0]
        $RelPath = [System.Uri]::UnescapeDataString($PathOnly.TrimStart('/'))
        if ([string]::IsNullOrWhiteSpace($RelPath)) {
            $RelPath = 'index.html'
        }

        $SafePath = $RelPath -replace '/', [System.IO.Path]::DirectorySeparatorChar
        $FullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $SafePath))

        if (-not $FullPath.StartsWith($RootDir, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
            $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 - Khong tim thay tai nguyen: $RelPath")
            Send-HttpResponse -Stream $Stream -StatusCode 404 -StatusText 'Not Found' -ContentType 'text/plain; charset=utf-8' -BodyBytes $NotFound
        } else {
            $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
            $Mime = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
            $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
            Send-HttpResponse -Stream $Stream -StatusCode 200 -StatusText 'OK' -ContentType $Mime -BodyBytes $Bytes
        }
    } catch {
        # Bỏ qua kết nối đóng sớm từ trình duyệt
    } finally {
        $Client.Close()
    }
}

try {
    while ($true) {
        $handled = $false
        foreach ($ls in $Listeners) {
            if ($ls.Pending()) {
                $client = $ls.AcceptTcpClient()
                Handle-HttpClient -Client $client
                $handled = $true
            }
        }
        if (-not $handled) {
            Start-Sleep -Milliseconds 30
        }
    }
} finally {
    foreach ($ls in $Listeners) {
        try { $ls.Stop() } catch {}
    }
    Write-Host "`nDa dung may chu cuc bo an toan." -ForegroundColor Yellow
}
