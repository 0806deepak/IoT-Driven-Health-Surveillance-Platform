import numpy as np
import os
import time                                #Import time library
import RPi.GPIO as GPIO                    #Import GPIO library                      #Set GPIO pin numbering 
GPIO.setwarnings(False)
GPIO.setmode(GPIO.BCM)

IN1=21
IN2=20

RELAY1=19
RELAY2=26
RELAY3=13
RELAY4=6

GPIO.setup(IN1, GPIO.OUT)
GPIO.setup(IN2, GPIO.OUT)
GPIO.setup(RELAY1, GPIO.OUT)
GPIO.setup(RELAY2, GPIO.OUT)
GPIO.setup(RELAY3, GPIO.OUT)
GPIO.setup(RELAY4, GPIO.OUT)

GPIO.output(IN1, False)
GPIO.output(IN2, False)
GPIO.output(RELAY1, False)
GPIO.output(RELAY2, False)
GPIO.output(RELAY3, False)
GPIO.output(RELAY4, False)

def FORWORD():
    print('FORWORD')
    GPIO.output(RELAY1,False)
    GPIO.output(RELAY2, True)
    GPIO.output(RELAY3,False)
    GPIO.output(RELAY4,True)
    
    
def BACKWORD():
    print('BACKWORD')
    GPIO.output(RELAY1,True)
    GPIO.output(RELAY2, False)
    GPIO.output(RELAY3,True)
    GPIO.output(RELAY4,False)
    
def STOP():
    print('STOP')
    GPIO.output(RELAY1, False)
    GPIO.output(RELAY2, False)
    GPIO.output(RELAY3, False)
    GPIO.output(RELAY4, False)
    GPIO.output(IN1, False)
    GPIO.output(IN2, False)

def LEFT():
    print('LEFT')
    GPIO.output(RELAY1,False)
    GPIO.output(RELAY2, True)
    GPIO.output(RELAY3,True)
    GPIO.output(RELAY4,False)
    

def RIGHT():
    print('RIGHT')
    GPIO.output(RELAY1,True)
    GPIO.output(RELAY2, False)
    GPIO.output(RELAY3,False)
    GPIO.output(RELAY4,True)
    
def OPEN():
    print('TRAY OPEN')
    GPIO.output(IN1,False)
    GPIO.output(IN2, True)

def CLOSE():
    print('TRAY CLOSE')
    GPIO.output(IN1,True)
    GPIO.output(IN2, False)
    
while True:
    data = input("Enter Command: ")
    print ("received data:", str(data))
    if str(data) == 'f':
        print('FORWARD')
        FORWORD()
        time.sleep(2)
    
    if str(data) == 'b':
        print('BACKWARD')
        BACKWORD()
        time.sleep(2)


    if str(data) == 'l':
        print('LEFT')
        LEFT()
        time.sleep(2)

    if str(data) == 'r':
        print('RIGHT')
        RIGHT()
        time.sleep(2)
        
    if str(data) == 's':
        print('STOP')
        STOP()
        time.sleep(2)
        
    if str(data) == 'o':
        print('Tray open')
        OPEN()
        time.sleep(2.5)
        STOP()
    
    if str(data) == 'c':
        print('Tray CLOSE')
        CLOSE()
        time.sleep(2.5)
        STOP()

