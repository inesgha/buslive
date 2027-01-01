# Image du service de sauvegarde : outils CLIENTS de PostgreSQL 17 (pg_dump, pg_restore,
# psql) et age (chiffrement des sauvegardes). Rien d'autre n'est utilisé (voir backup.sh,
# restore.sh, test-backup.sh).
# À construire depuis la RACINE du dépôt (fait par docker compose) :
#   docker build -f deploy/backup.Dockerfile -t buslive-backup .
#
# Image officielle postgres sous Debian 13 (trixie), le même Debian que la base
# (postgis/postgis:17-3.7). PostGIS n'est pas nécessaire ici : ses fonctions et ses types
# vivent dans la base (service « db ») ; pg_dump et pg_restore ne font que transporter
# les objets, dont « CREATE EXTENSION postgis », exécuté par le serveur.
# Le client doit avoir la MÊME version majeure que le serveur (17) : jamais un pg_dump
# plus ancien que la base.
# Utilisateur : root, comme toute image postgres lancée sans son script de démarrage.
# Il lit la clé privée montée en lecture seule (restore.sh) et écrit les sauvegardes
# dans /backups (fichiers 0644).
FROM postgres:19-trixie

RUN apt-get update && apt-get install -y --no-install-recommends age \
    && rm -rf /var/lib/apt/lists/*

COPY deploy/backup.sh /usr/local/bin/buslive-backup
RUN chmod 755 /usr/local/bin/buslive-backup

# Remplace le démarrage de PostgreSQL de l'image de base : ce conteneur ne fait que
# sauvegarder (loop, par défaut), une sauvegarde immédiate (once) ou restaurer (restore).
ENTRYPOINT ["/usr/local/bin/buslive-backup"]
CMD ["loop"]
