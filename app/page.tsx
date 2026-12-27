import { auth } from "@clerk/nextjs/server";
import { ExampleUniversity, University } from "@/components/University";

export default async function Home() {
  const { userId } = await auth();
  return userId ? <University account={userId} /> : <ExampleUniversity />;
}
