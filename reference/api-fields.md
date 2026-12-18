# الحقول اللي الشكل العام مبني عليها (من نداءات الصفحات العامة)

المصدر: النداءات اللي صفحاتهم العامة بتنفذها فعليًا، مسجّلة من `performance.getEntriesByType('resource')`
وانت بتفتح `/` و`/years/1` و`/course/83` و`/register` و`/login`. الردود المحفوظة في `reference/api/`
هي ردود GET عامة زي ما أي زائر بياخدها — **مفيش أي مسار أدمن أو محمي اتجرب**، ولا مسار اتخمّن.

| النداء | بيتنادى من | الملف |
|---|---|---|
| `GET https://api.mr-mohamed-saeed.com/api/governments` | /register | `api/governments.json` |
| `GET .../api/user/departments` | /register | `api/user-departments.json` |
| `GET .../api/sellables/year/1` | /years/1 | `api/sellables-year-1.json` |
| `GET .../api/sellables/83` | /course/83 | `api/sellables-83.json` |
| `GET .../api/sellables/course/83/content` | /course/83 | `api/sellables-course-83-content.json` |

## الحقول وشكل استخدامها

| الحقل | النوع | مكانه في الشاشة | عندنا |
|---|---|---|---|
| `id` | int | مسار الكورس `/course/:id` | `courses.id` (uuid) |
| `name` | string | عنوان كارت الكورس + عنوان صفحة الكورس | `courses.title` |
| `description` | string | وصف الكارت | `courses.summary` |
| `picture` | string | غلاف الكارت (نسبة ثابتة) | `courses.cover_image_url` + heuristic |
| `price` | string decimal | شيب السعر | `courses.price_cents` |
| `price_before_discount` | string decimal | سعر مشطوب قبل الخصم | **ناقص** — مفيش عمود خصم |
| `is_couponable` | 0/1 | إظهار «كوبون» | عندنا جدول كوبونات (`coupons`) |
| `category.titleFirst` / `titleLast` | string | اسم التصنيف على الكارت | `subjects.name` |
| `year` | string | فلتر السنة | `grades.slug` |
| `videos_count` | int | پيل «فيديوهات» | `count(videos)` |
| `exams_count` | int | پيل «امتحانات» | `count(exams)` |
| `hms_count` | int | پيل «واجبات» | `count(assignments)` |
| `books_count` | int | پيل «ملفات» | `count(course_files)` |
| `total_videos_duration` | int ثواني | «إجمالي ساعات المحتوى» | `sum(videos.duration_sec)` |
| `total_questions_quantity` | int | «إجمالي الأسئلة» | `count(question_bank where course)` |
| `first_free_video` | bool | شارة «أول فيديو مجاني» | `lessons.is_free_preview` |
| `have_certificate` | 0/1 | شارة شهادة | **ناقص** |
| `created_at` / `updated_at` | ISO | شيب «تاريخ الإنشاء / آخر تحديث» | `courses.created_at` — `updated_at` **ناقص** |
| `category_id` | int | تجميع كروت التصنيف في صفحة السنة | `courses.subject_id` |
| `prepaidable` | 0/1 | شراء مسبق | مش منطبق عندنا |
| `subscriptions_count` | int | عدّاد (بيظهر -1 للمجهول) | `count(subscriptions)` |
| `sectionables[].sectionable_type` | enum | أكورديون المحتوى (video/exam/…) | `lessons` + `videos` + `exams` |
| `sectionables[].sectionable.duration` | int ثواني | مدة كل عنصر | `videos.duration_sec` |
| `sectionables[].sectionable.is_free` | 0/1 | قفل/فتح العنصر | `lessons.is_free_preview` |
| `governments[].text` | string | قائمة المحافظات في التسجيل | تُكتب ثابتة (بيانات عامة) |
| `departments[].text` + `.year` | string | قائمة الصف/المسار في التسجيل | `grades` |

**ناقص عندنا ومحتاج قرار/عمود:** `price_before_discount`، `have_certificate`، `courses.updated_at`.
الباقي كله يتوصل من جداولنا الحالية في صفحة الكورس (الـپيلز) وصفحة السنة (كروت التصنيف بالعدد).
