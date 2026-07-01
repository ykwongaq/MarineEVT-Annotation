import os
import zipfile

dataset_path = "dataset/"

for root, dirs, files in os.walk(dataset_path):
    for file in files:
        if file.endswith(".zip"):
            # Delete the zip file
            zip_file_path = os.path.join(root, file)
            os.remove(zip_file_path)
            print(f"Deleted zip file: {zip_file_path}")
