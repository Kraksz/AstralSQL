# Security

The latest regular release of Astral SQL receives security fixes. Older versions
may not receive fixes independently.

Use [GitHub's private vulnerability report form](https://github.com/Kraksz/AstralSQL/security/advisories/new)
for security issues. You can also find it under **Security → Report a vulnerability**.
If you cannot access the form, request a private contact channel without
describing the vulnerability in public. Omit credentials, connection strings
and sensitive database contents from all reports.

Include the affected version, operating system, database engine, a minimal
reproduction using synthetic data, impact, and any proposed fix.

## Data boundaries

- Desktop database traffic goes directly to the database. Browser SQLite executes
  locally in a worker; the website cannot make native database TCP connections.
- Password persistence is opt-in through the OS credential vault. Profiles omit
  passwords. SQL text, saved queries, and history can contain sensitive literals
  and are stored on the device without an application encryption layer.
- Use verified TLS for direct remote connections or an authenticated SSH tunnel.
- SQL imports execute supplied SQL with the connected user's privileges. They
  can change or delete data, and some engines commit earlier statements even
  when a later statement fails. Review scripts and use appropriate DB permissions.
- Windows installers are currently unsigned. A successful build or test is not
  proof of malware safety or a substitute for trusted publisher signing.

Release checks and known validation gaps are recorded in `docs/release-checklist.md`.
