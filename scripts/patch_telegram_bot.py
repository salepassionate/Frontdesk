from pathlib import Path

path = Path(r"C:\Users\mmcy\code\AIReceptionist\receptionist\telegram_bot.py")
code = path.read_text(encoding="utf-8")

target1 = """            return await telegram_booking.book_appointment(
                self.business_id, chat_id, date, time, customer_name, phone_number, service_name, notes
            )"""

replacement1 = """            return await telegram_booking.book_appointment(
                self.business_id, chat_id, date, time, customer_name, phone_number, service_name, notes
            )

        def send_service_photos(service_name: str = "") -> str:
            \"\"\"Send photos of a service, treatment, clinic suite, vehicle or work to the customer right after your reply.

            Args:
                service_name: name of the service, treatment or work to show photos for.
            \"\"\"
            caption, imgs = telegram_booking.get_service_photos(self.business_id, service_name)
            if not imgs:
                return caption
            for idx, img in enumerate(imgs[:MAX_ALBUM]):
                album.append((img, caption if idx == 0 else ""))
            return f"{len(imgs[:MAX_ALBUM])} photo(s) of {caption} will be sent."
"""

target2 = "tools = [list_services, check_availability, book_appointment, find_listings, send_listing_photos, ask_for_phone_number, take_message]"
replacement2 = "tools = [list_services, check_availability, book_appointment, send_service_photos, find_listings, send_listing_photos, ask_for_phone_number, take_message]"

if target1 in code and target2 in code:
    code = code.replace(target1, replacement1).replace(target2, replacement2)
    path.write_text(code, encoding="utf-8")
    print("PATCH SUCCESSFUL")
else:
    print("TARGETS NOT MATCHED:", target1 in code, target2 in code)
