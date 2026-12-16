# Подключение редактора комнаты

Настройка выполняется один раз в отдельном проекте Supabase. Для работы редактора нужен включённый Data API со схемой public. Схема room_private должна оставаться закрытой.

1. В Authentication → Sign In / Providers включите Email и отключите Allow new users to sign up. В URL Configuration добавьте в Redirect URLs точный адрес `https://mattgrabar.github.io/MyRoom_Example/admin/`. Для шаблона Magic Link используйте стандартную ссылку `{{ .ConfirmationURL }}`.
2. В Authentication → Users создайте и подтвердите пользователя с нужным email. Для встроенной почты Supabase используйте адрес из команды проекта или настройте свой SMTP. Скопируйте UUID созданного пользователя.
3. В SQL Editor выполните [supabase.sql](supabase.sql). Затем выполните отдельно команду ниже, заменив значение в кавычках на скопированный UUID. Право редактирования проверяется при каждом обращении к закрытой функции.

```sql
insert into room_private.editors(uid) values ('UUID-пользователя') on conflict do nothing;
```

4. В [переменных GitHub Actions](https://github.com/mattgrabar/MyRoom_Example/settings/variables/actions) создайте две Repository variables. В `SUPABASE_URL` укажите URL проекта вида `https://имя-проекта.supabase.co`, в `SUPABASE_PUBLISHABLE_KEY` — публичный ключ формата `sb_publishable_…`. Оба значения видны посетителям. Приватные ключи сюда помещать нельзя.
5. Запустите [Publish room tour](https://github.com/mattgrabar/MyRoom_Example/actions/workflows/pages.yml) через Run workflow для main. После первого подключения последующие перестановки публикуются через базу.
6. Откройте [редактор](https://mattgrabar.github.io/MyRoom_Example/admin/), введите разрешённый адрес и перейдите по ссылке из письма. Сессия живёт в памяти открытой страницы. После перезагрузки нужна новая ссылка.

## Проверка

Переместите кресло и сохраните черновик. Откройте [тур](https://mattgrabar.github.io/MyRoom_Example/) в приватном окне и проверьте прежнюю позицию. Опубликуйте черновик и снова откройте тур. Проверьте новую позицию и возможность пройти через освободившееся место. Кнопка возврата предыдущей публикации действует сразу для всех новых открытий тура. При откате первой публикации восстанавливается исходная расстановка.

Если два редактора изменяют один черновик, сервер сохранит первую запись и сообщит о конфликте второму. Для загрузки актуальной версии войдите заново.
