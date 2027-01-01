// Only an explicit true in the server response enables a login method.
export function authOptions(value: unknown) {
  const data = value && typeof value === "object" ? value : {};
  return {
    google: "google" in data && data.google === true,
    password: "password" in data && data.password === true,
    register: "register" in data && data.register === true,
    dev: "dev" in data && data.dev === true,
  };
}
