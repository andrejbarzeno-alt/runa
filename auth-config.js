// Настройки входа и скачивания. url и anonKey — из Supabase: Project Settings → API
// (anon key публичный, его можно держать на сайте; секретный service_role сюда не класть никогда).
// Установщик лежит частями в закрытом хранилище (bucket), потому что бесплатный Supabase
// принимает файлы до 50 МБ; сайт после входа скачивает части и склеивает их в один .exe.
export default {
  url: 'https://lnafrvdrgzosjuovwlam.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuYWZydmRyZ3pvc2p1b3Z3bGFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxNzE0MjQsImV4cCI6MjExMjc0NzQyNH0.iSJ2ZKvDKpxNZNWaSHRqvf5RdV777oRqHUyzMtF_NVI',
  bucket: 'releases',
  version: '0.9.1',
  fileName: 'Runa Setup 0.9.1.exe',
  size: 158848000,
  parts: [
    '0.9.1/Runa-Setup-0.9.1.part1',
    '0.9.1/Runa-Setup-0.9.1.part2',
    '0.9.1/Runa-Setup-0.9.1.part3',
    '0.9.1/Runa-Setup-0.9.1.part4',
  ],
};
