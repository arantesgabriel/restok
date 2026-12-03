param([ValidateSet('Accounts','PreviewShare')][string]$Kind = 'Accounts')
$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'Windows_DPAPI_required' }
$privateRoot = 'D:\Gabriel\ClientAgentQA-restok-private'
New-Item -ItemType Directory -Force -Path $privateRoot | Out-Null
if ((Get-Item -LiteralPath $privateRoot).Attributes -band [IO.FileAttributes]::ReparsePoint) {
  throw 'invalid_restok_vault_location'
}
$identity = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
  $identity,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
Set-Acl -LiteralPath $privateRoot -AclObject $acl
if ($Kind -ceq 'PreviewShare') {
  $path = Join-Path $privateRoot 'preview-share.dpapi'
  $secret = Read-Host 'Cole o novo link privado do preview neste terminal' -AsSecureString
} else {
  $path = Join-Path $privateRoot 'accounts.dpapi'
  $email = Read-Host 'Email da conta fictícia do Restok'
  $password = Read-Host 'Senha da conta fictícia' -AsSecureString
  try {
    if (!$email -or !$password.Length) { throw 'empty_restok_account' }
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
    try {
      $payload = @{email=$email; password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)} |
        ConvertTo-Json -Compress
      $secret = ConvertTo-SecureString -String $payload -AsPlainText -Force
    } finally {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
      $payload = $null
    }
  } finally { $password.Dispose() }
}
try {
  if (!$secret.Length) { throw 'empty_restok_vault' }
  $temp = Join-Path $privateRoot ([guid]::NewGuid().ToString('N') + '.tmp')
  try {
    [IO.File]::WriteAllText($temp, ($secret | ConvertFrom-SecureString))
    [IO.File]::Move($temp, $path, $true)
  } finally { if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp } }
} finally { $secret.Dispose() }
Write-Output 'Cofre do Restok gravado para a conta Windows atual.'

