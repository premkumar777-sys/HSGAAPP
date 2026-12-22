# Backup and restore

The free Supabase plan keeps no backups. Until HSGA moves to a paid plan
(which adds daily backups), a GitHub job makes one every week. After that it
can stay on as an extra copy kept outside Supabase.

## What runs

`.github/workflows/weekly-backup.yml`, every Monday at 02:00 India time
(and whenever someone presses "Run workflow"):

1. `scripts/backup/backup.sh` copies every table's data (accounts and
   two-step settings, members, attendance, certificates, documents' records,
   events, audit log, ...) plus a copy of the schema for reference, and the
   uploaded files when storage keys are set.
2. The copy is packed and **encrypted with the backup passphrase**
   (AES-256, 600,000-round key stretching). The script opens it again to
   check it before keeping it. Backups over 90 MB are split into parts.
3. It is pushed to the **private** backups repository, which keeps the
   newest 12 weeks (`weekly/`). The repository holds a single commit, so old
   backups really disappear. The job refuses to run while that repository is
   public.

Left out on purpose: live sign-in sessions and one-time codes (everyone signs
in again after a restore) and Supabase's own internal storage settings.

If a run fails, its page on GitHub says which part failed. GitHub emails the person who last changed the workflow file.
GitHub pauses scheduled jobs in a public repository after 60 days without
any commits: if the project goes quiet, check the Actions tab, or press
"Run workflow" once a month.

## One-time setup (a repository admin, about 10 minutes)

Nobody else should see the database password or the passphrase: type them
straight into GitHub.

1. **Create the private repository.** On GitHub: New repository, name
   `hsga-backups`, **Private**, no README. Its full name (for example
   `premkumar777-sys/hsga-backups`) is the `BACKUP_REPO` secret below.
2. **Make a key that can only write to that repository.** In Terminal:
   ```bash
   ssh-keygen -t ed25519 -N "" -C hsga-backups -f ~/.ssh/hsga_backups_key
   ```
   - In `hsga-backups`: Settings > Deploy keys > Add deploy key. Title
     "weekly backup"; paste the contents of `~/.ssh/hsga_backups_key.pub`
     (`pbcopy < ~/.ssh/hsga_backups_key.pub` copies it); tick **Allow write
     access**.
   - The private half becomes the `BACKUP_REPO_DEPLOY_KEY` secret
     (`pbcopy < ~/.ssh/hsga_backups_key` copies it). Then delete both files.
3. **Add the secrets** in `HSGAAPP`: Settings > Secrets and variables >
   Actions > New repository secret.

   | Secret | Value |
   | --- | --- |
   | `BACKUP_REPO` | `owner/hsga-backups` |
   | `BACKUP_REPO_DEPLOY_KEY` | the private key from step 2 |
   | `BACKUP_DB_URL` | Supabase > Connect > **Session pooler** connection string, with the database password typed in place of `[YOUR-PASSWORD]` |
   | `BACKUP_PASSPHRASE` | a new long passphrase (at least 16 characters; 5–6 random words is good) |

   **Save the passphrase in a password manager and give a copy to an HSGA
   office bearer.** Without it no backup can ever be opened.
4. **Uploaded files (recommended).** Supabase > Storage > S3 Configuration >
   New access key. Add `BACKUP_S3_KEY_ID` and `BACKUP_S3_SECRET`. These keys
   can read and change every uploaded file: keep them only in GitHub.
5. **Run it once:** HSGAAPP > Actions > Weekly backup > Run workflow, then
   check `weekly/` in `hsga-backups` has a file.

If the database password changes, update `BACKUP_DB_URL`.

## Restoring

Restore into a **new, empty** project, never over the live one (the script
refuses a database that already has accounts). Get the backup from
`hsga-backups/weekly/` (all `.part-` files too, if it was split) and keep
the `.sha256` file next to it.

1. Create a new Supabase project (Mumbai), link it (`supabase link`), and
   build the schema from this repository's migrations at the commit named in
   the backup (`supabase db push --remote`). Push the settings
   (`supabase config push`), the edge functions and their secrets
   (see "Setup to remember when going live" in `hsga-questions-and-limits.md`).
2. Bring the data back:
   ```bash
   BACKUP_PASSPHRASE='…' scripts/backup/restore.sh weekly/hsga-backup-<date>.tar.gz.enc '<new project session pooler URL>'
   ```
   It checks the file, shows the backup's details, and restores everything
   in one transaction (all or nothing). Passwords and two-step settings come
   back as they were; everyone has to sign in again.
3. Uploaded files: open the backup
   (`openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in <file> | tar -xz`),
   then for each bucket folder under `backup/files/`:
   `aws s3 sync backup/files/<bucket> s3://<bucket> --endpoint-url <new project S3 endpoint> --region ap-south-1`
   with the new project's S3 keys.
4. Point the portal (Vercel environment variables) and the app (`eas.json`)
   at the new project.

### Practice restore (every few months)

On a Mac with the local Supabase running:

```bash
supabase db reset --no-seed
BACKUP_PASSPHRASE='…' scripts/backup/restore.sh <backup file> --local
```

It prints how many accounts, members and audit entries came back. Run
`supabase db reset` afterwards to go back to the test data. Only open real
backups on a trusted computer, and delete the decrypted files afterwards.
