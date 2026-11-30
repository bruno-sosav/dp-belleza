#!/usr/bin/env bash
# Arma la base del CI desde cero: usuarios, migraciones, seeds y la usuaria del panel.
set -euo pipefail

# MySQL corre en un contenedor: los usuarios entran por red, no por localhost.
sed "s/'@'localhost'/'@'%'/g" database/setup.sql | mysql -h 127.0.0.1 -u root -proot

# Migraciones con el mismo script que en producción (anota cada una en `migraciones`).
DB_USER=dp_dev DB_PASSWORD=dp_dev_local npm run migrar -w @dp/backend

for f in database/seeds/seed_01_servicios.sql database/seeds/seed_02_horarios.sql \
         database/seeds/ecommerce-datos-ejemplo.sql database/seeds/seed_03_turnos_demo.sql \
         database/seeds/seed_04_turnos_proximos.sql database/seeds/seed_05_pedidos_demo.sql \
         database/seeds/seed_06_envios_prueba.sql; do
  echo "→ $f"
  mysql -h 127.0.0.1 -u dp_dev -pdp_dev_local dp_belleza < "$f"
done

npm run crear-admin -w @dp/backend -- "CI" "$TEST_ADMIN_EMAIL" "$TEST_ADMIN_PASSWORD"
