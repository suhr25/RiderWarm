Add-Type -AssemblyName System.Drawing
foreach ($size in @(192,512)) {
    $bitmap = New-Object System.Drawing.Bitmap($size,$size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#0E1A2B'))
    $scale = $size / 192.0
    $graphics.ScaleTransform($scale,$scale)
    $shape = New-Object System.Drawing.Drawing2D.GraphicsPath
    $shape.AddBezier(107,28,114,67,68,74,79,105)
    $shape.AddBezier(79,105,82,89,93,84,103,76)
    $shape.AddBezier(103,76,100,101,126,106,126,127)
    $shape.AddBezier(126,127,126,170,62,170,62,127)
    $shape.AddBezier(62,127,41,84,93,71,107,28)
    $shape.CloseFigure()
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#FF7A1A'))
    $graphics.FillPath($brush,$shape)
    $output = Join-Path $PSScriptRoot "../apps/web/public/icon-$size.png"
    $bitmap.Save([System.IO.Path]::GetFullPath($output),[System.Drawing.Imaging.ImageFormat]::Png)
    $brush.Dispose(); $shape.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
