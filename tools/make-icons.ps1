# Generates the PWA PNG icons for STxCode from code (no external tools needed).
# Run from the repo root: powershell -NoProfile -ExecutionPolicy Bypass -File tools/make-icons.ps1
Add-Type -AssemblyName System.Drawing

function New-RoundRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-StxIcon([int]$size, [string]$outPath, [bool]$maskable) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)

    $navy = [System.Drawing.ColorTranslator]::FromHtml("#0f1a2e")
    $navyLight = [System.Drawing.ColorTranslator]::FromHtml("#1e3159")
    $green = [System.Drawing.ColorTranslator]::FromHtml("#5ee6a0")
    $blue = [System.Drawing.ColorTranslator]::FromHtml("#93c5fd")
    $red = [System.Drawing.ColorTranslator]::FromHtml("#fb7185")
    $redDark = [System.Drawing.ColorTranslator]::FromHtml("#9f1239")
    $yellow = [System.Drawing.ColorTranslator]::FromHtml("#ffd166")
    $brown = [System.Drawing.ColorTranslator]::FromHtml("#b45309")

    if ($maskable) {
        # Full-bleed background; keep the art inside the central safe zone.
        $bg = New-Object System.Drawing.SolidBrush $navy
        $g.FillRectangle($bg, 0, 0, $size, $size)
        $bg.Dispose()
        $scale = 0.66
    } else {
        $pad = $size * 0.03
        $r = $size * 0.22
        $path = New-RoundRectPath $pad $pad ($size - 2 * $pad) ($size - 2 * $pad) $r
        $p1 = New-Object System.Drawing.PointF 0, 0
        $p2 = New-Object System.Drawing.PointF $size, $size
        $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush $p1, $p2, $navyLight, $navy
        $g.FillPath($bg, $path)
        $bg.Dispose()
        $pen = New-Object System.Drawing.Pen $green, ([float]($size * 0.055))
        $g.DrawPath($pen, $path)
        $pen.Dispose()
        $path.Dispose()
        $scale = 0.82
    }

    # Draw the icon art in a 64x64 coordinate space, centered and scaled.
    $g.TranslateTransform($size / 2, $size / 2)
    $k = [float](($size * $scale) / 64.0)
    $g.ScaleTransform($k, $k)
    $g.TranslateTransform(-32, -32)

    # Antenna
    $antennaPen = New-Object System.Drawing.Pen $blue, 3.5
    $antennaPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $antennaPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($antennaPen, 32, 20, 32, 12)
    $antennaPen.Dispose()

    $redBrush = New-Object System.Drawing.SolidBrush $red
    $redPen = New-Object System.Drawing.Pen $redDark, 1.5
    $g.FillEllipse($redBrush, 28.5, 6, 7, 7)
    $g.DrawEllipse($redPen, 28.5, 6, 7, 7)
    $redBrush.Dispose()
    $redPen.Dispose()

    # Lightning bolt
    $pts = New-Object 'System.Drawing.PointF[]' 6
    $pts[0] = New-Object System.Drawing.PointF 36, 20
    $pts[1] = New-Object System.Drawing.PointF 22, 37
    $pts[2] = New-Object System.Drawing.PointF 30, 37
    $pts[3] = New-Object System.Drawing.PointF 27, 48
    $pts[4] = New-Object System.Drawing.PointF 43, 30
    $pts[5] = New-Object System.Drawing.PointF 34, 30
    $boltBrush = New-Object System.Drawing.SolidBrush $yellow
    $boltPen = New-Object System.Drawing.Pen $brown, 2
    $boltPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
    $g.FillPolygon($boltBrush, $pts)
    $g.DrawPolygon($boltPen, $pts)
    $boltBrush.Dispose()
    $boltPen.Dispose()

    $g.Dispose()
    $bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $outPath"
}

$outDir = Join-Path (Get-Location) "public\icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

New-StxIcon 180 (Join-Path $outDir "icon-180.png") $false
New-StxIcon 192 (Join-Path $outDir "icon-192.png") $false
New-StxIcon 512 (Join-Path $outDir "icon-512.png") $false
New-StxIcon 512 (Join-Path $outDir "icon-maskable-512.png") $true
