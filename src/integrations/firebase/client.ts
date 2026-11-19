import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFirebaseOptions } from "./config";

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let cachedServices: FirebaseServices | undefined;

/** Initializes the browser SDK once. Call this only from the Firebase host app. */
export function getFirebaseServices(): FirebaseServices {
  if (cachedServices) return cachedServices;

  const app = getApps().length > 0 ? getApp() : initializeApp(getFirebaseOptions());
  cachedServices = {
    app,
    auth: getAuth(app),
    db: getFirestore(app),
  };
  return cachedServices;
}
