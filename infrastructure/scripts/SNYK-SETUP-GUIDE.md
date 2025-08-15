# Snyk Setup Guide for Free Accounts (2024)

## 📝 Important Update for Free Accounts

As of 2024, Snyk has changed how API tokens work for free accounts:
- **Free accounts** get a **Personal Token** (not an Organization API key)
- This token has **limited API access** but works for CI/CD, CLI, and IDE integrations
- Organization API keys are only available for Pro/Enterprise accounts

## 🔐 Step 1: Get Your Personal Snyk Token

1. **Log into Snyk** at https://app.snyk.io

2. **Navigate to your Account Settings**:
   - Click on your profile picture (top right)
   - Select "Account settings"
   
3. **Find your Personal API Token**:
   - Look for "API Token" section
   - Click "Click to show" to reveal your token
   - Copy the token (it starts with a long string of characters)

4. **Important**: This is your PERSONAL token, not an organization token

## 🔗 Step 2: Connect Snyk to GitHub (Recommended)

For better integration, connect Snyk directly to your GitHub:

1. **In Snyk Dashboard**:
   - Go to Integrations
   - Select "GitHub"
   - Click "Connect to GitHub"

2. **Authorize Snyk**:
   - You'll be redirected to GitHub
   - Authorize Snyk to access your repositories
   - Select which repos Snyk can access (can select specific repos)

3. **Import Projects**:
   - Back in Snyk, click "Import projects"
   - Select `universal-stamps-protocol`
   - Snyk will automatically scan for vulnerabilities

## 🚀 Step 3: Add Token to GitHub Secrets

Add your personal token to GitHub for CI/CD:

```bash
# Using GitHub CLI
gh secret set SNYK_TOKEN --body "YOUR_PERSONAL_TOKEN_HERE" --repo RafaelOO/universal-stamps-protocol

# Or manually in GitHub:
# Go to Settings → Secrets and variables → Actions → New repository secret
# Name: SNYK_TOKEN
# Value: [Your personal token from Step 1]
```

## ⚙️ Step 4: Update GitHub Actions Workflow

The workflow should use the token like this:

```yaml
- name: Run Snyk to check for vulnerabilities
  uses: snyk/actions/node@master
  env:
    SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
  with:
    args: --severity-threshold=high
```

## 🔍 Step 5: Alternative - Snyk CLI Authentication

If you prefer not to use the GitHub integration:

```bash
# Install Snyk CLI
npm install -g snyk

# Authenticate with your token
snyk auth YOUR_PERSONAL_TOKEN_HERE

# Test it works
snyk test
```

## ⚠️ Limitations of Free Accounts

1. **No Organization API Keys** - Only personal tokens
2. **Limited API Access** - Token works for CLI/CI but not full API
3. **Test Limits** - 200 tests per month for private repos
4. **No Service Accounts** - Available only for Pro/Enterprise

## 🛠️ Troubleshooting

### "Organization API key not available"
This is normal for free accounts. Use your personal token instead.

### "Token not working in CI"
Ensure you're using the personal token from Account Settings, not trying to find an org key.

### "Rate limits exceeded"
Free accounts have 200 tests/month for private repos. Consider:
- Running Snyk only on main branch merges
- Using `--severity-threshold=high` to focus on critical issues

## 📊 What Snyk Does in CI/CD

With the token configured, Snyk will:
1. Scan dependencies for known vulnerabilities
2. Check license compliance
3. Identify outdated packages
4. Fail the build if critical issues found (configurable)

## 🚫 Optional: Skip Snyk in CI

If you prefer to skip Snyk scanning temporarily, modify the workflow:

```yaml
# Comment out or remove the Snyk step
# - name: Run Snyk to check for vulnerabilities
#   uses: snyk/actions/node@master
#   ...
```

Or make it non-blocking:

```yaml
- name: Run Snyk to check for vulnerabilities
  uses: snyk/actions/node@master
  continue-on-error: true  # Won't fail the build
  env:
    SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
```

## ✅ Summary

For free Snyk accounts in 2024:
1. Use your **personal token** from Account Settings
2. Add as `SNYK_TOKEN` to GitHub Secrets
3. Connect Snyk to GitHub for better integration
4. Accept the 200 tests/month limitation

The personal token will work for CI/CD scanning even though it's not an "Organization API key".