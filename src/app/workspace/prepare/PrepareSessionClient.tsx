"use client";

import Link from "next/link";
import { Header } from "@/components/header/Header";
import { buttonVariants } from "@/components/ui/button";

export default function PrepareSessionClient() {
    return (
        <div className="min-h-screen bg-white text-black">
            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
                <h1 className="font-display text-2xl font-bold tracking-[-0.03em]">
                    Prepare a Session
                </h1>
            </main>
        </div>
    );
}