import { Button } from 'primereact/button';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      icon={theme === 'dark' ? 'pi pi-sun' : 'pi pi-moon'}
      rounded
      text
      aria-label="Toggle light/dark theme"
      onClick={toggleTheme}
    />
  );
}
