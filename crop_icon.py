from PIL import Image
import sys

def crop_transparent(image_path):
    img = Image.open(image_path)
    img = img.convert("RGBA")
    
    # Get bounding box of the non-transparent alpha channel
    bbox = img.getbbox()
    if bbox:
        # Crop the image to the bounding box
        img_cropped = img.crop(bbox)
        # Add a tiny padding if desired, or just save
        img_cropped.save(image_path)
        print(f"Cropped {image_path} to {img_cropped.size}")
    else:
        print("Image is entirely transparent or bounding box not found.")

if __name__ == "__main__":
    crop_transparent(sys.argv[1])
