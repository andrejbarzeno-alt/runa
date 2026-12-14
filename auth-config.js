// Настройки входа и скачивания. url и anonKey — из Supabase: Project Settings → API
// (anon key публичный, его можно держать на сайте; секретный service_role сюда не класть никогда).
// Установщик лежит частями в закрытом хранилище (bucket), потому что бесплатный Supabase
// принимает файлы до 50 МБ; сайт после входа скачивает части и склеивает их в один .exe.
export default {
  url: 'https://lnafrvdrgzosjuovwlam.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuYWZydmRyZ3pvc2p1b3Z3bGFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNzE0MjQsImV4cCI6MjExMjc0NzQyNH0.iSJ2ZKvDKpxNZNWaSHRqvf5RdV777oRqHUyzMtF_NVI',
  bucket: 'releases',
  version: '1.0.0',
  fileName: 'Runa Setup 1.0.0.exe',
  size: 233954816,
  parts: [
    'Runa-Setup-1.0.0.part1',
    'Runa-Setup-1.0.0.part2',
    'Runa-Setup-1.0.0.part3',
    'Runa-Setup-1.0.0.part4',
    'Runa-Setup-1.0.0.part5',
  ],
};
