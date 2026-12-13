// Cria o código de ativação "1234" no emulador local (desenvolvimento).
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";

const env = await initializeTestEnvironment({ projectId: "demo-som-palco", firestore: { host: "127.0.0.1", port: 8080 } });
await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "config/ativacao"), { codigo: "1234" }));
await env.cleanup();
console.log("config/ativacao = 1234");
