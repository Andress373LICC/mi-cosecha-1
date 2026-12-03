# 🌾 Mi Cosecha
Finanzas personales y familiares en español (Lempira). HTML + CSS + JS puro, Firebase Auth + Firestore.

## Puesta en marcha
1. **Firebase Console → Configuración del proyecto → Tus apps → Web (`</>`)**: copia el `firebaseConfig` en `firebase-config.js`.
2. **Authentication → Método de acceso**: activa *Correo electrónico/contraseña*.
3. **Authentication → Configuración → Dominios autorizados**: agrega `TU_USUARIO.github.io`.
4. **Firestore Database → Reglas** (cada usuario solo ve sus datos):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
5. Sube estos archivos a la raíz del repositorio → **Settings → Pages → Deploy from branch → main / (root)**.

> La `apiKey` de Firebase web no es secreta; la seguridad la dan las reglas de arriba.

Para probar en local usa un servidor (XAMPP o `npx serve`); los módulos JS no funcionan abriendo el archivo con doble clic.
