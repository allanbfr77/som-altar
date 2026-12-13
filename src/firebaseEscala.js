import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

/**
 * Segundo app Firebase: projeto ANTIGO (escala-igreja), somente leitura.
 * Nenhuma escrita é feita aqui; a cota contínua fica no projeto novo.
 */
const env = import.meta.env;
export const dbEscala = env.VITE_ESCALA_PROJECT_ID
  ? getFirestore(
      initializeApp(
        {
          apiKey: env.VITE_ESCALA_API_KEY,
          authDomain: env.VITE_ESCALA_AUTH_DOMAIN,
          projectId: env.VITE_ESCALA_PROJECT_ID,
          appId: env.VITE_ESCALA_APP_ID,
        },
        "escala"
      )
    )
  : null;
