/** Pages load on demand so the first paint (login) stays small. */
export const page = <T extends Record<string, React.ComponentType>>(load: () => Promise<T>, name: keyof T) => ({
  lazy: async () => ({ Component: (await load())[name] }),
})
