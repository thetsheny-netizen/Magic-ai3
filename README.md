# MAGIC AI — projet Android prêt pour GitHub Actions

## Contenu
Projet Expo SDK 54, sources React Native, icône, configuration Android et workflow GitHub Actions.

## Générer l'APK
1. Téléversez tout le contenu de ce dossier dans la racine de votre dépôt GitHub (branche `main`).
2. Ouvrez l'onglet **Actions**.
3. Sélectionnez **Build MAGIC AI APK** puis **Run workflow**. Un push sur `main` lance aussi le build.
4. Attendez que le workflow soit vert.
5. Ouvrez l'exécution et téléchargez l'artefact **magic-ai-apk**.
6. Décompressez l'artefact et installez `app-release.apk` sur Android.

## Important sur l'automatisation
Le Radar actuel consulte Remotive et Arbeitnow seulement lorsque l'utilisateur appuie sur le bouton. L'application ne soumet pas encore de candidatures et ne confirme pas l'éligibilité RDC ni les moyens de retrait. L'envoi automatique nécessite une API officielle/autorisation de chaque plateforme et un backend sécurisé. Ne mettez jamais de mot de passe, clé API privée, PIN ou phrase de récupération dans l'application ou dans GitHub.

## Notes
- `app.json` pointe vers `assets/icon.png` (l'icône fournie est placée à cet emplacement).
- `versionCode` est passé à 4 pour distinguer cette compilation de la précédente.
- Cette préparation construit l'APK existant ; elle ne prétend pas créer de revenus ou envoyer des candidatures sans intégrations réelles.
