# Lynk Alpha — PostgreSQL RDS TLS deployment gate

This change prepares the NestJS runtime and TypeORM CLI migrations for private
RDS connectivity with **TLS certificate validation and DNS hostname verification**.
It does **not** deploy the backend, rotate passwords, or enable automatic rotation.

## Runtime configuration

Provide these in the backend container environment (not committed to Git):

- `NODE_ENV=production`
- `DB_HOST=<actual RDS DNS endpoint>`
- `DB_PORT=5432`
- `DB_NAME=lynk`
- `DB_USERNAME=lynk_app`
- `DB_PASSWORD=<credential resolved securely at runtime>`
- `DB_SSL_MODE=verify-full`
- `DB_SSL_CA_FILE=/run/rds/rds-ca-bundle.pem`
- `DB_SYNCHRONIZE=false`

Mount the trusted AWS RDS global CA bundle into the container at
`/run/rds/rds-ca-bundle.pem` as a read-only volume. The host-side copy seen
on the Alpha EC2 host was `/opt/lynk/alpha/certs/rds-ca-bundle.pem`.
A host path is **not automatically present inside a Docker container**.

The same variables and CA bundle must be supplied to TypeORM CLI migration
processes; migrations should use the dedicated migration identity when
appropriate, rather than the application account.

## Required gates before deploying / rotating

1. Build the backend container and execute all backend tests and lint checks.
2. Verify the container can read its CA file and establish a TLS-verified RDS
   connection. A CA-file presence test alone is insufficient.
3. Resolve application and migration credentials from their **respective**
   Secrets Manager secrets using narrowly scoped instance IAM permissions.
   Do not store passwords in the repository or Docker image.
4. Implement and verify credentials refresh on new pool connections (or
   controlled pool recreation and restart) before enabling rotation.
   TypeORM's current connection pool uses a fixed password at startup.
5. Verify connectivity through the private network and Redis authentication.
6. Run migrations explicitly; never use `DB_SYNCHRONIZE=true` in production.
7. Execute a controlled rotation with rollback and recovery tests, then
   consider enabling the scheduled rotation.

## Safety

`DB_SSL_MODE=disable` remains available only for local/nonproduction runs;
production fails closed. This PR does not introduce a Secrets Manager client
or an automatic credential refresh mechanism, and must **not** be treated as
authorization to rotate database credentials.
