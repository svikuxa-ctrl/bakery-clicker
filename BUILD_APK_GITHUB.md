# Бесплатная сборка APK через GitHub Actions

Этот проект содержит workflow `.github/workflows/build-apk.yml`. Он устанавливает Node.js, pnpm, Java и Android SDK, выполняет Expo prebuild, собирает installable debug APK и загружает его в раздел Artifacts.

Создай новый GitHub repository, загрузи содержимое этого архива в ветку `main`, затем открой вкладку **Actions** и запусти workflow **Build Android APK** через **Run workflow**. После завершения открой успешный запуск и скачай artifact `bakery-clicker-debug-apk`. Внутри будет `app-debug.apk`.

Debug APK подходит для установки на Android для проверки игры. Для публикации в Google Play потребуется отдельная release-подпись и настройка Play App Signing. В архив не входят личные ключи, `.env`, `node_modules`, кэши и локальные Android SDK-файлы.
