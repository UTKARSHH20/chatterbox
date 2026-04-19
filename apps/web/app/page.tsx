import { redirect } from "next/navigation";

export default function Home() {
  // A simple redirect to the main chat module
  redirect("/chat");
}
