$ErrorActionPreference='Stop'
$staged = Join-Path $PSScriptRoot 'staged'
$destination = 'D:\Gabriel\ClientAgentQA'
$files = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'install-manifest.json') | ConvertFrom-Json
$root = Get-Item -LiteralPath $destination
if (!$root.PSIsContainer -or ($root.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
  throw 'Diretório do framework inválido.'
}
foreach ($entry in $files) {
  $path = Join-Path $destination $entry.path
  if ($entry.path -cnotmatch '^(?:projects/restok/)?[a-zA-Z0-9.-]+$') { throw 'Destino inválido.' }
  $parent = Split-Path -Parent $path
  while ($parent -ine $destination) {
    if ((Test-Path -LiteralPath $parent) -and ((Get-Item -LiteralPath $parent).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
      throw "Diretório com redirecionamento: $parent"
    }
    $parent = Split-Path -Parent $parent
  }
  if ((Get-FileHash -LiteralPath (Join-Path $staged $entry.path)).Hash -cne $entry.installed) {
    throw "Arquivo preparado alterado: $($entry.path)"
  }
  if (Test-Path -LiteralPath $path) {
    $item = Get-Item -LiteralPath $path
    if ($item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
      throw "Destino inválido: $($entry.path)"
    }
    $hash = (Get-FileHash -LiteralPath $path).Hash
    if ($hash -cne $entry.original -and $hash -cne $entry.installed -and $hash -cne $entry.previous) {
      throw "Alteração local detectada: $($entry.path)"
    }
  } elseif ($entry.original) { throw "Original ausente: $($entry.path)" }
}
New-Item -ItemType Directory -Force -Path (Join-Path $destination 'projects/restok') | Out-Null
foreach ($entry in $files) {
  $path = Join-Path $destination $entry.path
  if ((Test-Path -LiteralPath $path) -and (Get-FileHash -LiteralPath $path).Hash -ceq $entry.installed) { continue }
  $temp = "$path.$([guid]::NewGuid().ToString('N')).tmp"
  try {
    Copy-Item -LiteralPath (Join-Path $staged $entry.path) -Destination $temp
    [IO.File]::Move($temp,$path,$true)
  } finally { if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp } }
}
'Configuração manual Restok instalada.'


