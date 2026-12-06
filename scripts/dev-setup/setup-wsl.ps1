# Prepares a Windows workstation to contribute to this repository: WSL 2, an Ubuntu LTS distribution, then provision.sh inside it.

<#
.SYNOPSIS
    Installs and provisions a WSL 2 development distribution, idempotently.

.DESCRIPTION
    Needs only what Windows ships: PowerShell 5.1 and wsl.exe. Every step checks the current state
    first, so the script can be run again at any time; it then only repairs or updates.

    1. Enables WSL (first run only: needs an elevated prompt and a reboot, then run it again).
    2. Updates WSL and adds the recommended settings missing from %USERPROFILE%\.wslconfig.
    3. Installs the distribution and creates the Linux user (you choose its password).
    4. Runs provision.sh in the distribution, then restarts it so that its settings apply.

.PARAMETER Distro
    WSL distribution to install, as listed by `wsl --list --online`.

.PARAMETER UserName
    Linux user. Defaults to the existing user of the distribution, else to the Windows user name.

.PARAMETER RepoUrl
    Repository cloned into ~/src/tools inside the distribution.

.PARAMETER NoOcr
    Skips Tesseract, needed only to read photos with family-hub outside its container.

.PARAMETER NoAnsible
    Skips Ansible Development Tools (Python and uv are still installed).

.PARAMETER NoExtras
    Skips zsh, the DevOps command-line tools (mise) and the Nerd Font for the prompt.

.PARAMETER MirroredNetworking
    Shares the Windows network interfaces with WSL (Windows 11 22H2+), the fix for most VPN issues.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\setup-wsl.ps1
#>
#Requires -Version 5.1
[CmdletBinding()]
param(
    [string]$Distro = 'Ubuntu-26.04',
    [ValidatePattern('^[a-z_][a-z0-9_-]{0,31}$')]
    [string]$UserName,
    [string]$RepoUrl = 'https://github.com/alexbosch3000/tools.git',
    [switch]$NoOcr,
    [switch]$NoAnsible,
    [switch]$NoExtras,
    [switch]$MirroredNetworking
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Without this, wsl.exe writes UTF-16 that PowerShell 5.1 reads as text padded with NUL characters.
$env:WSL_UTF8 = '1'

# Exit code by which provision.sh asks for a restart of the distribution (systemd just enabled).
$ExitRestartWsl = 10

function Write-Step([string]$Message) {
    Write-Host "$(Get-Date -Format s) [INFO] $Message"
}

function Invoke-Wsl {
    # Runs wsl.exe and fails on a non-zero exit code, which native commands do not do by themselves.
    & wsl.exe @args
    if ($LASTEXITCODE -ne 0) { throw "wsl.exe $($args -join ' ') failed with exit code $LASTEXITCODE" }
}

function Test-Administrator {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    return (New-Object Security.Principal.WindowsPrincipal $identity).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-Distributions {
    $names = & wsl.exe --list --quiet 2>$null
    if ($LASTEXITCODE -ne 0) { return @() }
    return @($names | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

function Install-WslPlatform {
    if (Get-Command wsl.exe -ErrorAction SilentlyContinue) {
        & wsl.exe --status *> $null
        if ($LASTEXITCODE -eq 0) { return }
    }
    if (-not (Test-Administrator)) {
        throw 'WSL is not installed yet: run this script once from an elevated PowerShell (Run as administrator).'
    }
    Write-Step 'enabling WSL'
    Invoke-Wsl --install --no-distribution
    Write-Host 'WSL is enabled. Restart Windows, then run this script again (no elevation needed).'
    exit 0
}

function Add-IniDefault {
    # Adds Key=Value to [Section] of an INI file held as a list of lines, unless the key is already
    # set there: a value the user chose always wins. Returns $true when a line was added.
    param([System.Collections.Generic.List[string]]$Lines, [string]$Section, [string]$Key, [string]$Value)
    $header = -1
    $end = $Lines.Count
    for ($i = 0; $i -lt $Lines.Count; $i++) {
        $line = $Lines[$i].Trim()
        if ($line -match '^\[(.+)\]$') {
            if ($header -ge 0) { $end = $i; break }
            if ($Matches[1].Trim() -ieq $Section) { $header = $i }
        } elseif ($header -ge 0 -and $line -match "^$([regex]::Escape($Key))\s*=") {
            return $false
        }
    }
    if ($header -lt 0) {
        if ($Lines.Count -gt 0 -and $Lines[$Lines.Count - 1].Trim()) { $Lines.Add('') }
        $Lines.Add("[$Section]")
        $Lines.Add("$Key=$Value")
    } else {
        while ($end -gt $header + 1 -and -not $Lines[$end - 1].Trim()) { $end-- }
        $Lines.Insert($end, "$Key=$Value")
    }
    return $true
}

function Set-WslConfig {
    # %USERPROFILE%\.wslconfig applies to the WSL 2 VM shared by every distribution. Settings are
    # added only when absent, so an existing file keeps the user's own tuning.
    #  - guiApplications=false: no WSLg compositor; VS Code runs on Windows, so this saves memory.
    #  - autoMemoryReclaim=dropcache: memory the Linux page cache holds goes back to Windows when
    #    the VM is idle (the VM otherwise keeps it), the most conservative of the reclaim modes.
    #  - networkingMode=mirrored (opt-in): Linux shares the Windows network interfaces, which fixes
    #    most VPN and IPv6 issues; it needs Windows 11 22H2.
    # sparseVhd is deliberately not set: WSL marks sparse virtual disks as unsafe (corruption risk).
    $path = Join-Path $env:USERPROFILE '.wslconfig'
    $lines = New-Object 'System.Collections.Generic.List[string]'
    if (Test-Path $path) {
        $lines.AddRange([string[]](Get-Content -LiteralPath $path))
    } else {
        $lines.Add('# WSL 2 settings shared by every distribution; apply them with: wsl --shutdown')
    }

    $changed = $false
    if (Add-IniDefault $lines 'wsl2' 'guiApplications' 'false') { $changed = $true }
    if (Add-IniDefault $lines 'experimental' 'autoMemoryReclaim' 'dropcache') { $changed = $true }
    if ($MirroredNetworking) {
        if ([Environment]::OSVersion.Version.Build -lt 22621) {
            Write-Warning 'Mirrored networking needs Windows 11 22H2 or later: skipped.'
        } elseif (Add-IniDefault $lines 'wsl2' 'networkingMode' 'mirrored') {
            $changed = $true
        }
    }
    if ($lines -match '^\s*sparseVhd\s*=\s*true') {
        Write-Warning "$path enables sparseVhd: every new distribution gets a sparse disk, which can corrupt files. Remove the line (the development distribution is switched back to a regular disk anyway)."
    }

    if ($changed) {
        [IO.File]::WriteAllLines($path, $lines, (New-Object Text.UTF8Encoding $false))
        Write-Step "updated $path (applies after 'wsl --shutdown', which stops every distribution)"
    } else {
        Write-Step "$path already configured"
    }
}

function Install-NerdFont {
    # The prompt (Starship) draws git, Kubernetes and language symbols from a Nerd Font, which must
    # be installed on Windows, where the terminal renders the text. winget ships with Windows 11.
    if ($NoExtras) { return }
    $id = 'DEVCOM.JetBrainsMonoNerdFont'
    if (-not (Get-Command winget.exe -ErrorAction SilentlyContinue)) {
        Write-Warning "winget is not available: install a Nerd Font by hand (https://www.nerdfonts.com)."
        return
    }
    & winget.exe list --id $id --exact --accept-source-agreements *> $null
    if ($LASTEXITCODE -eq 0) {
        Write-Step 'JetBrainsMono Nerd Font already installed'
        return
    }
    Write-Step 'installing JetBrainsMono Nerd Font'
    & winget.exe install --id $id --exact --silent --accept-source-agreements --accept-package-agreements
    if ($LASTEXITCODE -ne 0) { Write-Warning "winget could not install $id (exit code $LASTEXITCODE)." }
}

function Disable-SparseDisk {
    # A distribution created while .wslconfig sets sparseVhd=true keeps a sparse disk even after the
    # setting is removed. Sparse disks have produced zero-filled files (Maven artifacts read as NUL
    # bytes), so the development distribution is always switched back to a regular disk. The
    # distribution must be stopped for that; running the command again is harmless.
    & wsl.exe --terminate $Distro *> $null
    & wsl.exe --manage $Distro --set-sparse false
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "Could not turn off the sparse disk of $Distro (exit code $LASTEXITCODE)."
    }
}

function Install-Distribution {
    if ((Get-Distributions) -contains $Distro) {
        Write-Step "$Distro already installed"
        return
    }
    Write-Step "installing $Distro"
    Invoke-Wsl --install --distribution $Distro --no-launch
    if (-not ((Get-Distributions) -contains $Distro)) {
        throw "$Distro was not registered; check 'wsl --list --online' for the exact name."
    }
}

function Resolve-LinuxUser {
    # A user created earlier (by the distribution's first launch or a previous run) is reused.
    $existing = "$(& wsl.exe -d $Distro -u root -- sh -c 'getent passwd 1000 | cut -d: -f1')".Trim()
    if ($existing) {
        if ($UserName -and $UserName -ne $existing) {
            Write-Warning "$Distro already has the user '$existing'; using it instead of '$UserName'."
        }
        return $existing
    }
    $name = $UserName
    if (-not $name) { $name = ($env:USERNAME.ToLower() -replace '[^a-z0-9_-]', '') }
    if ($name -notmatch '^[a-z_][a-z0-9_-]{0,31}$') {
        throw "'$name' is not a valid Linux user name; pass -UserName."
    }
    Write-Step "creating the Linux user $name (member of sudo)"
    Invoke-Wsl -d $Distro -u root -- useradd --create-home --shell /bin/bash --uid 1000 --groups sudo $name
    Write-Host "Choose the Linux password of $name (asked by sudo):"
    Invoke-Wsl -d $Distro -u root -- passwd $name
    return $name
}

function Invoke-Provision([string]$User) {
    $script = Join-Path $PSScriptRoot 'provision.sh'
    # A copy saved with Windows line endings would fail in bash with obscure errors.
    if ([IO.File]::ReadAllText($script).Contains("`r`n")) {
        throw "$script has CRLF line endings; convert it to LF (the repository's .gitattributes does it on checkout)."
    }
    $provisionArgs = @('--repo-url', $RepoUrl)
    if ($NoOcr) { $provisionArgs += '--no-ocr' }
    if ($NoAnsible) { $provisionArgs += '--no-ansible' }
    if ($NoExtras) { $provisionArgs += '--no-extras' }

    for ($attempt = 1; $attempt -le 2; $attempt++) {
        Write-Step "running provision.sh in $Distro as $User"
        & wsl.exe -d $Distro -u $User --cd $PSScriptRoot -- bash ./provision.sh @provisionArgs
        if ($LASTEXITCODE -eq 0) { return }
        if ($LASTEXITCODE -ne $ExitRestartWsl) { throw "provision.sh failed with exit code $LASTEXITCODE" }
        Write-Step "restarting $Distro to start systemd"
        Invoke-Wsl --terminate $Distro
    }
    throw 'provision.sh still asks for a restart; check the [boot] section of /etc/wsl.conf.'
}

if ([Environment]::OSVersion.Version.Build -lt 19041) {
    throw 'WSL 2 needs Windows 10 version 2004 (build 19041) or later.'
}

Install-WslPlatform
Write-Step 'updating WSL'
Invoke-Wsl --update
Invoke-Wsl --set-default-version 2
Set-WslConfig
Install-NerdFont
Install-Distribution
Disable-SparseDisk
$linuxUser = Resolve-LinuxUser
Invoke-Provision $linuxUser

# Applies /etc/wsl.conf and the docker group membership, both read when the distribution starts.
Invoke-Wsl --terminate $Distro
Write-Step 'done'
Write-Host @"

Open the distribution:   wsl -d $Distro
Check an app:            cd ~/src/tools/apps/my-todo-list && make ci
Edit with VS Code:       install the 'WSL' extension, then: code --remote wsl+$Distro /home/$linuxUser/src/tools
Terminal font:           select 'JetBrainsMono Nerd Font' in Windows Terminal (profile > Appearance)
                         and in VS Code (terminal.integrated.fontFamily) for the prompt symbols
"@
