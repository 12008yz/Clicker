# Деплой и обновления через git

На сервере один каталог, код только из репозитория — без scp с Windows.

## Первый раз

```bash
apt-get install -y git
git clone https://github.com/12008yz/Clicker.git /opt/tapforge
cd /opt/tapforge
cp .env.shared-domain.example .env
nano .env   # секреты, PORT=3001 если на :3000 уже loveapp
```

Nginx (novayaglava + loveapp + pyBot):

```bash
cp /opt/tapforge/deploy/loveapp-novayaglava.full.conf /etc/nginx/sites-enabled/loveapp
nginx -t && systemctl reload nginx
```

Деплой:

```bash
chmod +x /opt/tapforge/scripts/server-deploy.sh
/opt/tapforge/scripts/server-deploy.sh --nginx
```

`.env` на проде **не в git** — не перезатирай при `git pull`.

## Каждое обновление

```bash
cd /opt/tapforge
git pull
./scripts/server-deploy.sh
```

Конфиг nginx менялся в репо:

```bash
git pull
./scripts/server-deploy.sh --nginx
```

## Webhook

`USE_POLLING=0` — без webhook бот молчит. С VPS `api.telegram.org` часто не отвечает — **с Windows**:

```powershell
$env:BOT_TOKEN = "..."
$env:PUBLIC_API_URL = "https://novayaglava.space"
$env:BOT_SECRET_TOKEN = "..."
.\scripts\set-webhook.ps1
```

См. [DEPLOY_SAME_DOMAIN.md](./DEPLOY_SAME_DOMAIN.md) (порт **3001**, если loveapp на 3000).