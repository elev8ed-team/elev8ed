import type { Metadata } from "next"
import { DemoClient } from "./DemoClient"

export const metadata: Metadata = {
  title: "Elev8Ed Live Demo — College Committee Operating System",
  description:
    "Explore Elev8Ed's interactive read-only demo: operational dashboard, real-time Kanban tasks, recruitment pipeline & scoring, events & attendance, finances ledger, and CertiSwift QR certificate studio.",
}

export default function DemoPage() {
  return <DemoClient />
}
