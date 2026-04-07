require 'webrick'

dir = '/Users/glo/Desktop/PesteNegra'

server = WEBrick::HTTPServer.new(
  Port: 8080,
  DocumentRoot: dir,
  BindAddress: '0.0.0.0'
)

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }

server.start
