"use client"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"

export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme()
  return (
    <Button variant="ghost" size="icon" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun className="h-[1.2rem] w-[1.2rem] transition-[opacity,scale] duration-200 ease-out dark:scale-75 dark:opacity-0" />
      <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-75 opacity-0 transition-[opacity,scale] duration-200 ease-out dark:scale-100 dark:opacity-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
}