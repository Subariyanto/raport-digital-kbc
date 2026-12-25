"use client";
import dynamic from "next/dynamic";
const Client = dynamic(() => import("./PageClient"), { ssr: false });
export default function Page() { return <Client />; }
