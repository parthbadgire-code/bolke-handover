"use client";

import React from "react";
import { useRouter } from "next/navigation";
import BolkeAuthScreen from "@/components/AuthScreen";

export default function LoginPage() {
  const router = useRouter();
  return (
    <BolkeAuthScreen
      initialMode="login"
      onAuthenticated={() => {
        router.push("/");
        router.refresh();
      }}
    />
  );
}
