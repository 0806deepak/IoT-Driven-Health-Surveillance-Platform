import datetime
import telepot
from robot import *

bot = telepot.Bot("8268182104:AAFx_i-s0r4wRkmjz0B1kWEvSlOaLwwNNhs")
chat_id = "1875167747"

while True:
    current_time = datetime.datetime.now().strftime("%H:%M")
#     print(current_time)
    if current_time == "14:40":
        PATH1()
        time.sleep(5)
        from recognition import *
