import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyDtPQQTbU3YtKgvQ1myI1WYeJN8bJhCvRY",
  authDomain: "calhacks-8f4b1.firebaseapp.com",
  databaseURL: "https://calhacks-8f4b1-default-rtdb.firebaseio.com",
  projectId: "calhacks-8f4b1",
  storageBucket: "calhacks-8f4b1.appspot.com",
  messagingSenderId: "903104128348",
  appId: "1:903104128348:web:bfebc86ed5fd93ee8f3444",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
