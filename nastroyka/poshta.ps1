<#
Стъпка 2 от 2, след prilozhenie.ps1. Пуска се от администратор на Exchange. Може да се повтори.
Дава на приложението право да праща само от booking@buladmin.eu. Кутията вече съществува и не се променя.
Промяната влиза в сила до 2 часа.

  Install-Module ExchangeOnlineManagement -Scope CurrentUser                      # веднъж
  powershell -ExecutionPolicy Bypass -File nastroyka\poshta.ps1
#>
param([string]$Kutiya = 'booking@buladmin.eu')
$ErrorActionPreference = 'Stop'
$k = @{}
foreach ($red in [IO.File]::ReadAllLines((Join-Path (Split-Path $PSScriptRoot -Parent) '.dev.vars'))) { if ($red -match '^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$') { $k[$Matches[1]] = $Matches[2] } }
if (-not $k.SP_KLIENT -or -not $k.SP_OBEKT) { throw 'Първо пуснете nastroyka\prilozhenie.ps1.' }
if (-not (Get-Command Connect-ExchangeOnline -ErrorAction SilentlyContinue)) { throw 'Липсва модул. Пуснете: Install-Module ExchangeOnlineManagement -Scope CurrentUser' }
$IME = 'БУЛАДМИН booking, писма'; $OBHVAT = 'БУЛАДМИН booking, кутия'; $ROLYA = 'Application Mail.Send'; $obekt = $k.SP_OBEKT

Connect-ExchangeOnline -ShowBanner:$false -DisableWAM # входът е в браузъра
try {
  $vrazka = Get-ConnectionInformation | Select-Object -First 1
  if ("$($vrazka.TenantID)" -ne $k.SP_TENANT) { throw 'Влезли сте в друга организация. Нищо не е променено.' }
  Write-Host "Влезли сте като: $($vrazka.UserPrincipalName)"

  $kutiyata = Get-Mailbox -Identity $Kutiya -ErrorAction SilentlyContinue
  if (-not $kutiyata) { throw "Няма кутия $Kutiya. Нищо не е променено." }
  if ("$($kutiyata.PrimarySmtpAddress)" -ne $Kutiya) { throw "Адресът $Kutiya е допълнителен на $($kutiyata.PrimarySmtpAddress). Нищо не е променено." }
  Write-Host "Ползва се кутията $Kutiya, $($kutiyata.DisplayName) ($($kutiyata.RecipientTypeDetails))."

  if (-not (Get-ServicePrincipal -Identity $obekt -ErrorAction SilentlyContinue)) { $null = New-ServicePrincipal -AppId $k.SP_KLIENT -ObjectId $obekt -DisplayName $IME }
  $filtar = "ExchangeGuid -eq '$($kutiyata.ExchangeGuid)'"
  if (Get-ManagementScope -Identity $OBHVAT -ErrorAction SilentlyContinue) { Set-ManagementScope -Identity $OBHVAT -RecipientRestrictionFilter $filtar } else { $null = New-ManagementScope -Name $OBHVAT -RecipientRestrictionFilter $filtar }
  $dadeni = @(Test-ServicePrincipalAuthorization -Identity $obekt -Resource $Kutiya)
  if (-not ($dadeni | Where-Object { $_.RoleName -eq $ROLYA })) { $null = New-ManagementRoleAssignment -App $obekt -Role $ROLYA -CustomResourceScope $OBHVAT }

  # Проверка: правото е за тази кутия и за никоя друга.
  $dadeni = @(Test-ServicePrincipalAuthorization -Identity $obekt -Resource $Kutiya)
  if (-not ($dadeni | Where-Object { $_.RoleName -eq $ROLYA -and "$($_.InScope)" -eq 'True' })) { throw 'Правото не важи за кутията.' }
  $druga = Get-Mailbox -ResultSize 5 -WarningAction SilentlyContinue | Where-Object { $_.ExchangeGuid -ne $kutiyata.ExchangeGuid } | Select-Object -First 1
  if ($druga -and (Test-ServicePrincipalAuthorization -Identity $obekt -Resource $druga.PrimarySmtpAddress | Where-Object { "$($_.InScope)" -eq 'True' })) { throw 'Правото важи и за чужда кутия. Проверете обхвата в Exchange.' }
  Write-Host "Готово. Приложението може да праща само от $Kutiya."
} finally { Disconnect-ExchangeOnline -Confirm:$false }
