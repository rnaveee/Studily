export function isAt(pathname: string, paths: string[] = []): boolean {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
