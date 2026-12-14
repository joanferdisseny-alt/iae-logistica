import { Login } from "../access";

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const { next, reason } = await searchParams;
  return <Login next={typeof next === "string" ? next : undefined} reason={reason} />;
}
