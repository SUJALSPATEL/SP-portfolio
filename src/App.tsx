import { profile } from '@/content/profile'
import { ThemeController } from '@/theme/ThemeController'

export function App() {
  return (
    <ThemeController>
      <main>
        <section id="about" className="scene grid content-center px-8" tabIndex={-1}>
          <h1 className="display text-7xl">{profile.name}</h1>
          <p className="mt-6 text-xl">{profile.role}</p>
        </section>
      </main>
    </ThemeController>
  )
}
