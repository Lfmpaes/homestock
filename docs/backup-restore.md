# Backup and Restore Guide

HomeStock keeps everything in two places. Back up both:

| What | Where | Notes |
| --- | --- | --- |
| SQLite database | `data/homestock.db` (or `DATABASE_PATH`), plus `homestock.db-wal` and `homestock.db-shm` while the app is running | Items, stock, movements, users, sessions, settings |
| Uploaded images | `data/uploads/` (or `UPLOADS_DIR`) | Immutable `<uuid>.webp` files; the database stores their paths |

Docker volumes: `homestock-data` (mounted at `/app/data`) and `homestock-uploads` (mounted at `/app/data/uploads`). The commands below use the container name `homestock` and the volume names from the example [`compose.yaml`](../compose.yaml); adjust them if yours differ.

Take a backup before every upgrade (see [Deployment guide](./deployment.md#upgrades-and-rollback)) and on a schedule you are comfortable with. Store copies somewhere other than the server.

## Backup from the app

Open **Settings → Backups and data** and choose **Download backup**. Keep the ZIP private and store it off the server. It is unencrypted and contains password hashes and session tokens. The archive includes a consistent SQLite snapshot, uploaded WebP photos and a versioned manifest. Avoid editing the household while making or restoring a backup.

To restore, first download a copy of the current household. Choose a trusted, unmodified HomeStock ZIP under **Restore backup**, enter your current password, confirm replacement and select **Restore backup**. HomeStock checks the archive, database integrity and relationships, then upgrades older schemas in a temporary copy. Update HomeStock first if the backup is newer. Restore replaces all household records and photos, including accounts and sessions. Previously signed-in devices may regain access. If prompted, sign in with the credentials from the backup and review signed-in devices.

The app supports up to 50 MiB compressed, 150 MiB expanded and 2,000 files including the database and manifest. Each photo can be up to 5 MiB. Allow space for temporary copies and configure any reverse proxy to accept the upload plus form overhead. If the download fails, HomeStock returns to Backups and data with an error. For larger households, use the manual procedures below. SQLite changes are transactional and file errors trigger photo rollback, but a power failure during replacement can interrupt the filesystem changes. Keep the original backup until you verify the result.

### CSV files

Download individual lists for spreadsheets. To add items, use **Download CSV template**, replace the example and save as UTF-8 with commas. Each row creates a new item and preferred product. Repeat imports create duplicates. Only `name` is required. Blank category defaults to Food and blank unit to `unit`. Use `unit`, `package`, `box`, `bottle`, `container`, `can`, `kg`, `g`, `l`, `ml`, `roll`, `pair` or `other`. Use decimal points, nonnegative quantities and prices, and YYYY-MM-DD dates. Positive current stock creates a batch with the supplied expiration and price and records a starting movement. New group and spot names are created automatically. The limit is 5 MiB and 1,000 data rows. Row 1 is the header. Correct any errors and resubmit the whole file. CSV lists cannot restore accounts, history or photos.

## Why you must not just copy `homestock.db`

HomeStock runs SQLite in WAL mode. While the app is running, recent writes can live in `homestock.db-wal` and not yet in `homestock.db`. Copying only `homestock.db` with `cp` on a running instance can produce a backup that is missing recent changes or is inconsistent. Use one of these safe methods:

1. **Online backup (app keeps running):** `sqlite3 ... ".backup ..."`, `VACUUM INTO`, or the same SQLite backup API through Node.js. They produce a consistent, single-file copy.
2. **Offline copy (app stopped):** stop the app cleanly, then copy `homestock.db`, `homestock.db-wal`, and `homestock.db-shm` together (or just the main file after a clean shutdown, which checkpoints the WAL). Copying while stopped is also the simplest way to include everything in one archive.

For uploads, copy the folder. Images are never modified after they are written, so a copy of a running instance is safe. Copy uploads first and the database second: every image the database references will then exist in the backup (an extra image that no row references is harmless).

## Bare-metal and systemd installs

Using the `sqlite3` command line tool (install `sqlite3` from your package manager):

```bash
BACKUP_DIR=~/homestock-backups/$(date +%F-%H%M)
mkdir -p "$BACKUP_DIR"

# 1. Uploads
cp -a /var/lib/homestock/uploads "$BACKUP_DIR/uploads"

# 2. Database: online, consistent, safe while the app is running
sqlite3 /var/lib/homestock/homestock.db ".backup '$BACKUP_DIR/homestock.db'"

# Alternative to .backup:
# sqlite3 /var/lib/homestock/homestock.db "VACUUM INTO '$BACKUP_DIR/homestock.db'"
```

`VACUUM INTO` writes a compacted copy and fails if the target file already exists. `.backup` also works while writes are happening.

To do an offline copy instead:

```bash
sudo systemctl stop homestock
cp -a /var/lib/homestock/homestock.db* "$BACKUP_DIR/"      # database + -wal + -shm if present
sudo systemctl start homestock
```

Without the `sqlite3` tool, use Node.js from the app directory (uses the SQLite backup API of `better-sqlite3`):

```bash
cd /opt/homestock
node -e "const D=require('better-sqlite3'); const db=new D(process.argv[1],{fileMustExist:true}); db.backup(process.argv[2]).then(()=>{console.log('backup ok'); db.close()})" \
  /var/lib/homestock/homestock.db "$BACKUP_DIR/homestock.db"
```

## Docker backups

### Online backup (container keeps running)

The image has no `sqlite3` binary, but it contains `better-sqlite3`, which exposes SQLite's online backup API:

```bash
mkdir -p backup

# 1. Uploads (read-only mount)
docker run --rm -v homestock-uploads:/uploads:ro -v "$PWD/backup":/backup busybox:1.37 \
  tar czf /backup/uploads-$(date +%F).tar.gz -C /uploads .

# 2. Database: consistent snapshot created inside the container, then copied out
docker exec homestock node -e "const D=require('better-sqlite3'); const db=new D('/app/data/homestock.db',{fileMustExist:true}); db.backup('/tmp/homestock-backup.db').then(()=>{console.log('backup ok'); db.close()})"
docker cp homestock:/tmp/homestock-backup.db "backup/homestock-$(date +%F).db"
docker exec homestock rm /tmp/homestock-backup.db
```

### Offline backup (stop, archive both volumes, start)

```bash
mkdir -p backup
docker stop homestock            # or: docker compose stop homestock
docker run --rm \
  -v homestock-data:/data:ro -v homestock-uploads:/uploads:ro -v "$PWD/backup":/backup \
  busybox:1.37 tar czf /backup/homestock-volumes-$(date +%F).tar.gz -C / data uploads
docker start homestock           # or: docker compose start homestock
```

A clean stop checkpoints the WAL, so the archive contains a complete database (any `-wal`/`-shm` files are included as well).

### Bind mounts

If you use bind mounts (`./data`, `./uploads`), apply the bare-metal commands to those folders. If you set `UPLOADS_DIR`, copy that directory instead.

## Verify a backup

Always check a backup before relying on it. These commands only read the copy.

With `sqlite3`:

```bash
sqlite3 backup/homestock-2026-01-01.db "PRAGMA integrity_check; PRAGMA user_version;"
```

Expected output: `ok` on the first line, then the schema version number (it is the number of migrations that were applied to the database, and it should match the version of HomeStock that wrote the backup).

Without `sqlite3`, using the image:

```bash
docker run --rm --entrypoint node -v "$PWD/backup":/b homestock:local \
  -e "const D=require('better-sqlite3'); const db=new D('/b/homestock-2026-01-01.db',{fileMustExist:true}); console.log(db.pragma('integrity_check',{simple:true}), 'user_version', db.pragma('user_version',{simple:true}))"
```

This needs write access to the folder (the backup keeps the WAL journal mode flag) and is run as a non-root user, so make the backup folder writable by uid 1000 or copy the file to a temporary folder first.

Also confirm the uploads archive lists files: `tar tzf backup/uploads-2026-01-01.tar.gz | head`.

## Restore

Restoring replaces the current data. If the current data might still be useful, take a fresh backup first.

A backup from a newer HomeStock version cannot be restored into an older app: the older app refuses to open it (see [Upgrades and rollback](./deployment.md#upgrades-and-rollback)). Restoring a backup from an older version into a newer app is fine; the app migrates it on startup.

### Bare-metal and systemd

```bash
sudo systemctl stop homestock

# Keep the old data in case you need it again
sudo mv /var/lib/homestock /var/lib/homestock.before-restore
sudo install -d -o homestock -g homestock -m 750 /var/lib/homestock

# Database: copy the backup file in. Do NOT leave stale -wal / -shm files from the old database.
sudo install -o homestock -g homestock -m 640 "$BACKUP_DIR/homestock.db" /var/lib/homestock/homestock.db

# Uploads
sudo cp -a "$BACKUP_DIR/uploads" /var/lib/homestock/uploads
sudo chown -R homestock:homestock /var/lib/homestock

sudo systemctl start homestock
```

If your backup is a set of `homestock.db`, `homestock.db-wal`, and `homestock.db-shm` files from an offline copy, restore all three together.

### Docker

From the online-backup files:

```bash
docker stop homestock

# Database (remove stale WAL/SHM files so SQLite does not replay old writes onto the restored file)
docker run --rm -v homestock-data:/data -v "$PWD/backup":/backup:ro busybox:1.37 sh -c \
  'rm -f /data/homestock.db /data/homestock.db-wal /data/homestock.db-shm \
   && cp /backup/homestock-2026-01-01.db /data/homestock.db \
   && chown 1000:1000 /data/homestock.db'

# Uploads (replace the folder contents)
docker run --rm -v homestock-uploads:/uploads -v "$PWD/backup":/backup:ro busybox:1.37 sh -c \
  'rm -rf /uploads/* /uploads/.[!.]* 2>/dev/null; tar xzf /backup/uploads-2026-01-01.tar.gz -C /uploads && chown -R 1000:1000 /uploads'

docker start homestock
```

From an offline volume archive:

```bash
docker stop homestock
docker run --rm -v homestock-data:/data -v homestock-uploads:/uploads -v "$PWD/backup":/backup:ro busybox:1.37 sh -c \
  'rm -rf /data/* /uploads/* && tar xzf /backup/homestock-volumes-2026-01-01.tar.gz -C / && chown -R 1000:1000 /data /uploads'
docker start homestock
```

### After restoring

1. Check the logs for startup or migration errors (`docker logs homestock`, `journalctl -u homestock`).
2. Open the app, sign in, and spot-check recent items and a few images.
3. Optionally run the verification commands above against the restored database.

## A simple routine

- Before every upgrade: online backup, verify, then upgrade.
- Weekly or daily: run the online backup from cron or a systemd timer, keep several generations, and copy them off the machine.
- Occasionally: restore a backup into a scratch instance to prove the procedure works.
