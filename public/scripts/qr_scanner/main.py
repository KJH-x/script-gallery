import datetime
import logging
import os
import subprocess
import sys
import tkinter
import traceback
from tkinter import simpledialog  # For message boxes

import win32api
import win32con
import win32gui

HAS_PIL = True
try:
    from PIL import Image, ImageGrab
except ImportError:
    HAS_PIL = False
    print("PIL (Pillow) not installed. QR code scanning will not work.")

HAS_PYZBAR = True
try:
    from pyzbar import pyzbar
except ImportError:
    HAS_PYZBAR = False
    print("pyzbar not installed. QR code scanning will not work.")

HAS_KEYBOARD = True
try:
    import keyboard
except ImportError:
    HAS_KEYBOARD = False
    print("keyboard is not installed, shortcut is not avaliable")

HAS_PYPERCLIP = True
try:
    import pyperclip
except ImportError:
    HAS_PYPERCLIP = False
    print("pyperclip need to install for copy QR content to clipboard")

# Constants
FONT_STYLE_1 = ("等线 bold", 20)
FONT_STYLE_2 = ("等线", 20)
FONT_STYLE_3 = ("等线", 15)
FONT_STYLE_4 = ("等线 bold", 15)
FONT_STYLE_5 = ("等线", 10)
NEW_SCAN_DEFAULT = "🔍"
COPY_STATUS_DEFAULT = "就\n绪"
COPY_STATUS_FAIL = "请\n重\n试"
COPY_STATUS_SUCCESS = "已\n复\n制"
HINT = "\nctrl_alt_shift_Q (Keyboard is needed)"

# Configure logging
logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(levelname)s - %(message)s',
                    filename='qr_scanner.log') # Optional: Log to a file

# Initialize logger
logger = logging.getLogger(__name__)

def set_console_title(title: str):
    """Sets the console title."""
    ctypes.windll.kernel32.SetConsoleTitleW(title)

def set_console_encoding(encoding: str = "utf-8"):
    """Sets the console encoding to UTF-8."""
    if os.name == 'nt':  # Windows
        try:
            import io
            sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding=encoding)
            sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding=encoding)
        except Exception as e:    # If the code encounter an error, the character will be displayed correctly
            logger.error(f"Failed to change console encoding: {e}")

def setup_console(console_title: str, console_color: int = 0):
    """Sets up the console environment."""
    set_console_encoding()
    set_console_title(console_title)  # Use 'set_console_title' instead of os.system
    os.chdir(sys.path[0])

    if console_color != 0:
        # Windows only
        ctypes.windll.kernel32.SetConsoleTextAttribute(
                ctypes.windll.kernel32.GetStdHandle(-11), console_color)

def decode_qr_code():
    """Decodes QR codes from a screenshot and copies the content to the clipboard."""
    if not (HAS_PIL and HAS_PYZBAR):
        tkinter.messagebox.showerror("Error", "PIL or pyzbar is not installed, QR code scanning disabled.")
        return

    try:
        pic_name = datetime.datetime.now().strftime('%y%m%d_%H%M%S') + ".bmp" # Use .bmp for compatibility without cv2
        image = ImageGrab.grab()  # Get a PIL image
        qrs = decode_qr_from_image(image, pic_name)

        if not qrs:
            change_status(0)  # Failure status
        else:
           change_status(1)   # Success status

    except Exception as e:
        logger.exception("Error during QR code detection:")
        change_status(0) # Failure status and notify the user.
        tkinter.messagebox.showerror("Error", f"Could not decode QR code: {e}") # Notify user

def decode_qr_from_image(image: ImageGrab.Image, pic_name: str) -> list | bool:   # PIL Image, not cv2 image
    """Decodes QR codes from a PIL image object and returns a list of decoded results."""
    try:
        qr_codes = pyzbar.decode(image) # direct use PIL object for decode

        if qr_codes:
            for qr_code in qr_codes:
                content = qr_code.data.decode("UTF8")
                if HAS_PYPERCLIP == True:
                    pyperclip.copy(content)  # Copy to clipboard if available
                else:
                    tkinter.messagebox.showinfo("Info", content)  # Show the decoded data instead
        return qr_codes
    except Exception as e:    # Catch any error during decoding
        logger.error(f"Error decoding QR code: {e}")
        tkinter.messagebox.showerror("Decoding Error", f"Error decoding QR code: {e}")  # Notify user
        return False

def change_status(success):
    global copy_status
    background_color = "#89ba3a" if success else "#6c0000"
    status_text = COPY_STATUS_SUCCESS if success else COPY_STATUS_FAIL

    copy_status.configure(text=status_text, bg=background_color)

def update_time():
    global time_info, mainWindow
    time_info.config(
        text=datetime.datetime.now().strftime('%m-%d %H:%M:%S') + HINT)
    mainWindow.after(100, update_time)

def window_setup():
    global mainWindow, new_scan, copy_status, quit_scan, time_info

    new_scan = tkinter.Button(mainWindow, text=NEW_SCAN_DEFAULT,
                              command=decode_qr_code, font=FONT_STYLE_2)
    copy_status = tkinter.Label(mainWindow, text=COPY_STATUS_DEFAULT,
                                font=FONT_STYLE_4, bg="#61afe0", fg="#FFFFFF")
    quit_scan = tkinter.Button(mainWindow, text="❌", bg="#FF0000",
                               fg="white", activebackground="white", command=mainWindow.destroy, font=FONT_STYLE_2)
    time_info = tkinter.Label(mainWindow, fg="white", font=FONT_STYLE_5, bg="#002036",
                              text=datetime.datetime.now().strftime('%m-%d %H:%M:%S')+HINT)

    time_info.grid(column=0, columnspan=2, row=0, sticky="WNE")
    new_scan.grid(column=0, columnspan=1, row=1, sticky="WNE")
    quit_scan.grid(column=1, columnspan=1, row=1, sticky="WNE")
    copy_status.grid(column=2, columnspan=1, row=0, rowspan=2, sticky="WNS")

    # 窗口拖动
    time_info.bind("<Button-1>", MouseDown)
    time_info.bind("<B1-Motion>", MouseMoveW1)
    copy_status.bind("<Button-1>", MouseDown)
    copy_status.bind("<B1-Motion>", MouseMoveW2)

    mainWindow.configure(bg="#000000")
    (CursorX, CursorY) = win32api.GetCursorPos()
    # 去掉标题栏 设置置顶
    mainWindow.overrideredirect(1)
    mainWindow.attributes("-topmost", 1)
    mainWindow.after(10, update_time)
    mainWindow.geometry(f"+{CursorX}+{CursorY}")

def MouseDown(event):
    global mousX, mousY

    mousX = event.x
    mousY = event.y

def MouseMoveW1(event):
    global mainWindow, mousX, mousY

    osx = mousX+time_info.winfo_x()
    osy = mousY+time_info.winfo_y()
    mainWindow.geometry(f'+{event.x_root - osx}+{event.y_root - osy}')

def MouseMoveW2(event):
    global mainWindow, mousX, mousY

    osx = mousX+copy_status.winfo_x()
    osy = mousY+copy_status.winfo_y()
    mainWindow.geometry(f'+{event.x_root - osx}+{event.y_root - osy}')

if __name__ == '__main__':
    try:
        setup_console("scan_qr_console")

        ctypes.windll.shcore.SetProcessDpiAwareness(1)

        #add the keyboard hotkey function under condition of the keyboard package is installed.
        if HAS_KEYBOARD == True:
            keyboard.add_hotkey("ctrl+alt+shift+Q", decode_qr_code)
        else:
            print("keyboard package is not installed, hotkey unavailable")

        mainWindow = tkinter.Tk()
        mainWindow.title("QR Scanner")

        window_setup()

        win32gui.ShowWindow(win32gui.FindWindow(
            0, "QR Scanner"), win32con.HIDE_WINDOW)  # Set window title correct
        mainWindow.mainloop()

    except Exception:
        logger.exception("Unhandled exception in main loop:")
        input()