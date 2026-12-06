import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";

export function getFirebaseAdminApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    const error = new Error("Firestore is not configured. Set FIREBASE_PROJECT_ID.");
    error.status = 503;
    throw error;
  }

  const existingApp = getApps().find((app) => app.name === "[DEFAULT]");
  if (existingApp) {
    if (existingApp.options.projectId && existingApp.options.projectId !== projectId) {
      throw new Error("The initialized Firebase Admin app uses a different project ID.");
    }
    return existingApp;
  }

  return initializeApp({
    credential: applicationDefault(),
    projectId,
  });
}
