FROM python:3.11.1
LABEL MAINTAINER="AliD"

ENV TZ=Asia/Tehran

RUN apt-get -y update && apt-get -y upgrade && apt-get install vim nano -y
RUN apt-get -y install binutils libproj-dev gdal-bin ffmpeg libsm6 libxext6 cron

WORKDIR /web_api

COPY requirements.txt requirements.txt
#RUN python -m pip install --upgrade pip && pip install -r requirements.txt
RUN pip install -r requirements.txt
COPY . .

CMD ["sh", "entrypoint.sh"]
