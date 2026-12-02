import spidev
import time

# SPI setup
spi = spidev.SpiDev()
spi.open(0, 0)  # Open bus 0, device 0
spi.max_speed_hz = 1350000

# Function to read data from a specific channel of the MCP3008
def read_channel(channel):
    # Perform SPI transaction and store the returned bits
    adc = spi.xfer2([1, (8 + channel) << 4, 0])
    data = ((adc[1] & 3) << 8) + adc[2]
    return data

# Convert ADC value to voltage
def convert_to_voltage(adc_value, V_ref=3.3):
    return (adc_value * V_ref) / 1023.0

# Mapping function for NPK and pH values based on sensor specifications
def map_sensor_value(voltage, min_value, max_value, sensor_min, sensor_max):
    return sensor_min + (sensor_max - sensor_min) * (voltage - min_value) / (max_value - min_value)

# Function to convert LM35 sensor reading to temperature (in Celsius)
def lm35_temperature(voltage):
    return voltage * 100.0  # 10mV per degree Celsius, so multiply by 100

# Main loop
# try:
#     while True:
#         # Read sensor channels (adjust channel numbers accordingly)
#         ecg = read_channel(1)   # Example channel for pH
# 
#         # Convert ADC values to voltage
#         ecg_value = convert_to_voltage(ecg)
# 
#         # Map voltage to meaningful values (this mapping may vary based on the sensor model)
#         ecg_reading = map_sensor_value(ecg_value, 0.0, 3.3, 0, 100)              
# 
#         # Print the sensor values
#         print(f"ECG: {ecg_reading:.2f}")
# 
#         time.sleep(1)
# 
# except KeyboardInterrupt:
#     spi.close()
